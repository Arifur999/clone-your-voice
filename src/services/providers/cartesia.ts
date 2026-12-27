import "server-only";
import { transcribeModelOf } from "@/lib/providers/catalog";
import { readGender } from "@/lib/providers/gender";
import type { Connection } from "@/types/tts.types";
import { callProvider, jsonBody, readAudio, TIMEOUT_MS } from "./http";
import type { SpeechProvider, TranscribeInput } from "./provider.types";
import { singleSpeaker, type SpokenWord } from "./singleSpeaker";

// https://docs.cartesia.ai/api-reference. Every request must name the API version.
const VERSION_HEADER = { "Cartesia-Version": "2026-08-14" };

const MAX_VOICE_PAGES = 5;

interface CartesiaVoice {
  id: string;
  name: string;
  is_owner: boolean;
  gender?: string | null;
}

const loadVoices = async (connection: Connection, filter: Record<string, string>, maxPages: number) => {
  const voices: CartesiaVoice[] = [];
  for (let page = 0; page < maxPages; page += 1) {
    const last = voices.at(-1);
    const query = new URLSearchParams({ limit: "100", ...filter, ...(last && { starting_after: last.id }) });
    const response = await callProvider(connection, `/voices?${query}`, { headers: VERSION_HEADER });
    const { data, has_more } = (await response.json()) as { data: CartesiaVoice[]; has_more: boolean };
    voices.push(...data);
    if (!has_more || data.length === 0) break;
  }
  return voices;
};

const requestTranscript = async (connection: Connection, { audio, language }: TranscribeInput, withWords = false) => {
  const form = new FormData();
  form.set("file", audio);
  form.set("model", transcribeModelOf(connection));
  form.set("language", language);
  if (withWords) form.set("timestamp_granularities[]", "word");
  const response = await callProvider(connection, "/stt", {
    method: "POST",
    headers: VERSION_HEADER,
    body: form,
    timeoutMs: TIMEOUT_MS.transcribe,
  });
  return (await response.json()) as { text: string; words?: SpokenWord[] };
};

export const cartesiaProvider: SpeechProvider = {
  async check(connection) {
    await callProvider(connection, "/voices?limit=1", { headers: VERSION_HEADER });
  },

  async listVoices(connection) {
    const [mine, bangla] = await Promise.all([
      loadVoices(connection, { is_owner: "true" }, MAX_VOICE_PAGES),
      loadVoices(connection, { is_owner: "false", language: "bn" }, 1),
    ]);
    // Cartesia's samples need the API key, so the browser cannot play them.
    return [...mine, ...bangla].map((voice) => ({
      id: voice.id,
      name: voice.name,
      isMine: voice.is_owner,
      isReady: true,
      gender: readGender([voice.gender]),
      previewUrl: null,
    }));
  },

  async synthesize(connection, { text, voiceId, modelId, language, speed }) {
    const body = jsonBody({
      model_id: modelId,
      transcript: text,
      voice: { id: voiceId },
      language,
      output_format: { container: "mp3", sample_rate: 44_100, bit_rate: 128_000 },
      generation_config: { speed },
    });
    const response = await callProvider(connection, "/tts/bytes", {
      ...body,
      headers: { ...body.headers, ...VERSION_HEADER },
      timeoutMs: TIMEOUT_MS.speech,
    });
    return readAudio(response);
  },

  async transcribe(connection, input) {
    return (await requestTranscript(connection, input)).text;
  },

  async transcribeTimed(connection, input) {
    const { text, words = [] } = await requestTranscript(connection, input, true);
    return singleSpeaker(text, words);
  },

  async cloneVoice(connection, { name, language, clip }) {
    const form = new FormData();
    form.set("clip", clip);
    form.set("name", name);
    form.set("language", language);
    form.set("access", "private");
    const response = await callProvider(connection, "/voices/clone", {
      method: "POST",
      headers: VERSION_HEADER,
      body: form,
      timeoutMs: TIMEOUT_MS.clone,
    });
    return { id: ((await response.json()) as { id: string }).id, isReady: true };
  },

  async deleteVoice(connection, voiceId) {
    await callProvider(connection, `/voices/${encodeURIComponent(voiceId)}`, { method: "DELETE", headers: VERSION_HEADER });
  },
};
