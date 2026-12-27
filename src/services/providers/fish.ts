import "server-only";
import { transcribeModelOf } from "@/lib/providers/catalog";
import { readGender } from "@/lib/providers/gender";
import type { Connection, ProviderVoice, TimedText } from "@/types/tts.types";
import { callProvider, jsonBody, readAudio, TIMEOUT_MS } from "./http";
import type { SpeechProvider, TranscribeInput } from "./provider.types";

// https://docs.fish.audio/api-reference

interface FishVoice {
  _id: string;
  title: string;
  state: "created" | "training" | "trained" | "failed";
  tags?: string[];
  samples?: { audio?: string }[];
}

const toVoice = (voice: FishVoice, isMine: boolean): ProviderVoice => ({
  id: voice._id,
  name: voice.title,
  isMine,
  isReady: voice.state === "trained",
  gender: readGender(voice.tags ?? []),
  previewUrl: voice.samples?.[0]?.audio ?? null,
});

interface FishTranscript {
  text: string;
  segments: Omit<TimedText, "speaker">[];
  speaker_turns?: TimedText[];
}

const requestTranscript = async (connection: Connection, { audio, language }: TranscribeInput, options: Record<string, string>) => {
  const form = new FormData();
  form.set("audio", audio);
  form.set("language", language);
  // Without this, sounds such as [laughter] are written into the text.
  form.set("tag_audio_events", "false");
  for (const [name, value] of Object.entries(options)) form.set(name, value);
  const response = await callProvider(connection, "/v1/asr", {
    method: "POST",
    headers: { model: transcribeModelOf(connection) },
    body: form,
    timeoutMs: TIMEOUT_MS.transcribe,
  });
  return (await response.json()) as FishTranscript;
};

export const fishProvider: SpeechProvider = {
  async check(connection) {
    await callProvider(connection, "/model?self=true&page_size=1");
  },

  async listVoices(connection) {
    const load = async (query: string, isMine: boolean) => {
      const response = await callProvider(connection, `/model?${query}`);
      const { items } = (await response.json()) as { items: FishVoice[] };
      // One that failed never becomes ready.
      return items.filter(({ state }) => state !== "failed").map((voice) => toVoice(voice, isMine));
    };
    // The public library also holds clones uploaded by strangers. Only voices that Fish
    // licensed, or that were designed from a description, are offered here.
    const [mine, library] = await Promise.all([
      load("self=true&page_size=100&sort_by=created_at", true),
      load("source=licensed&source=voice_design&language=bn&language=en&page_size=50", false),
    ]);
    const mineIds = new Set(mine.map((voice) => voice.id));
    return [...mine, ...library.filter((voice) => !mineIds.has(voice.id))];
  },

  async synthesize(connection, { text, voiceId, modelId, language, speed }) {
    const body = jsonBody({
      text,
      reference_id: voiceId,
      language,
      format: "mp3",
      sample_rate: 44_100,
      mp3_bitrate: 128,
      // Slower than the default, but the best quality.
      latency: "normal",
      // The free models refuse the request when a speed is set.
      ...(speed !== 1 && { prosody: { speed } }),
    });
    const response = await callProvider(connection, "/v1/tts", {
      ...body,
      headers: { ...body.headers, model: modelId },
      timeoutMs: TIMEOUT_MS.speech,
    });
    return readAudio(response);
  },

  async transcribe(connection, input) {
    // Without diarize=false, marks such as <|speaker:0|> are written into the text.
    return (await requestTranscript(connection, input, { diarize: "false" })).text;
  },

  async transcribeTimed(connection, input) {
    const { segments, speaker_turns } = await requestTranscript(connection, input, { ignore_timestamps: "false" });
    return { turns: speaker_turns ?? [], words: segments.map((word) => ({ ...word, speaker: "" })) };
  },

  async cloneVoice(connection, { name, clip }) {
    const form = new FormData();
    form.set("type", "tts");
    form.set("train_mode", "fast");
    form.set("visibility", "private");
    form.set("title", name);
    form.set("voices", clip);
    const response = await callProvider(connection, "/model", { method: "POST", body: form, timeoutMs: TIMEOUT_MS.clone });
    const { id, isReady } = toVoice((await response.json()) as FishVoice, true);
    return { id, isReady };
  },

  async deleteVoice(connection, voiceId) {
    await callProvider(connection, `/model/${encodeURIComponent(voiceId)}`, { method: "DELETE" });
  },
};
