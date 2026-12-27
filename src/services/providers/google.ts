import "server-only";
import { translationPrompt } from "@/lib/dub/translation";
import { languageLocale } from "@/lib/languages";
import { transcribeModelOf, translateModelOf } from "@/lib/providers/catalog";
import { readGender } from "@/lib/providers/gender";
import { GOOGLE_STUDIO_VOICES, studioSampleUrl } from "@/lib/providers/googleVoices";
import { toMp3, toSpeechWav } from "@/services/ffmpeg.services";
import type { Connection, ProviderVoice, TimedText } from "@/types/tts.types";
import { callProvider, jsonBody, ProviderError, TIMEOUT_MS } from "./http";
import type { SpeechProvider, TranscribeInput } from "./provider.types";

// The Gemini API: https://ai.google.dev/gemini-api/docs/speech-generation

const CLONE_MODEL = "gemini-3.8-flash-tts";
// Google accepts 10 to 30 seconds of the voice to clone.
const MAX_CLONE_SECONDS = 30;

interface GoogleVoice {
  id: string;
  display_name?: string;
  // The reference and Google's own example disagree about where this is.
  gender?: string;
  prompted?: { gender?: string };
}

interface WordInfo {
  type: string;
  text: string;
  speaker?: string;
  start_offset?: string;
  end_offset?: string;
}

interface Interaction {
  steps?: { type: string; content?: { type: string; text?: string; data?: string; annotations?: WordInfo[] }[] }[];
}

const request = async (connection: Connection, path: string, options: Parameters<typeof callProvider>[2] = {}) =>
  callProvider(connection, path, { ...options, auth: { "x-goog-api-key": connection.apiKey } });

const interact = async (connection: Connection, body: object, timeoutMs: number) => {
  // store: false, because Google otherwise keeps a copy of every request.
  const response = await request(connection, "/interactions", { ...jsonBody({ ...body, store: false }), timeoutMs });
  const { steps = [] } = (await response.json()) as Interaction;
  return steps.filter((step) => step.type === "model_output").flatMap((step) => step.content ?? []);
};

const readText = (content: Awaited<ReturnType<typeof interact>>) => content.map((part) => part.text ?? "").join("").trim();

const listVoicesBy = async (connection: Connection, filter: [string, string][]) => {
  const response = await request(connection, `/voices?${new URLSearchParams([...filter, ["page_size", "200"]])}`);
  return ((await response.json()) as { voices?: GoogleVoice[] }).voices ?? [];
};

const requestTranscript = async (connection: Connection, { audio, language }: TranscribeInput, mode?: object) => {
  // MP3 is accepted for sure, unlike the WebM that browsers record.
  const mp3 = await toMp3(Buffer.from(await audio.arrayBuffer()));
  return interact(
    connection,
    {
      model: transcribeModelOf(connection),
      input: [{ type: "audio", data: mp3.toString("base64"), mime_type: "audio/mp3" }],
      generation_config: { transcription_config: { language_codes: [languageLocale(language)], ...(mode && { mode }) } },
    },
    TIMEOUT_MS.transcribe,
  );
};

// "12.300s" -> 12.3
const toSeconds = (offset = "0s") => Number.parseFloat(offset);

// Joins the words that one speaker says in a row.
const toTurns = (words: TimedText[]) =>
  words.reduce<TimedText[]>((turns, word) => {
    const current = turns.at(-1);
    if (!current || current.speaker !== word.speaker) return [...turns, word];
    return [...turns.slice(0, -1), { ...current, text: `${current.text} ${word.text}`, end: word.end }];
  }, []);

export const googleProvider: SpeechProvider = {
  async check(connection) {
    await request(connection, "/voices?page_size=1");
  },

  async listVoices(connection) {
    const [mine, bangla] = await Promise.all([
      listVoicesBy(connection, [["type", "replicated"], ["type", "prompted"]]),
      listVoicesBy(connection, [["type", "prebuilt"], ["language_code", "bn-BD"], ["language_code", "bn-IN"]]),
    ]);
    const toVoice = ({ id, display_name, gender, prompted }: GoogleVoice, isMine: boolean, previewUrl: string | null = null): ProviderVoice => ({
      id,
      name: display_name || id,
      isMine,
      isReady: true,
      gender: readGender([gender, prompted?.gender]),
      previewUrl,
    });
    const studio = Object.entries(GOOGLE_STUDIO_VOICES).flatMap(([gender, voices]) =>
      Object.entries(voices).map(([id, style]) => ({ id, display_name: `${id} (${style})`, gender })),
    );
    const extra = bangla.filter(({ id }) => !studio.some((voice) => voice.id === id));
    return [...mine.map((voice) => toVoice(voice, true)), ...studio.map((voice) => toVoice(voice, false, studioSampleUrl(voice.id))), ...extra.map((voice) => toVoice(voice, false))];
  },

  // Gemini hears the language from the text itself and has no speed setting.
  async synthesize(connection, { text, voiceId, modelId }) {
    const content = await interact(
      connection,
      {
        model: modelId,
        input: [{ type: "user_input", content: [{ type: "text", text }] }],
        response_format: { type: "audio" },
        generation_config: { speech_config: [{ voice: voiceId }] },
      },
      TIMEOUT_MS.speech,
    );
    const audio = content.findLast((part) => part.type === "audio")?.data;
    if (!audio) throw new ProviderError({ key: "{api} sent no audio back. Change the text a little and try again.", values: { api: connection.name } });
    return toMp3(Buffer.from(audio, "base64"));
  },

  async transcribe(connection, input) {
    return readText(await requestTranscript(connection, input));
  },

  async transcribeTimed(connection, input) {
    const content = await requestTranscript(connection, input, {
      type: "verbatim",
      diarization_mode: "speaker",
      timestamp_granularities: ["word"],
    });
    const words = content
      .flatMap((part) => part.annotations ?? [])
      .filter((annotation) => annotation.type === "word_info")
      .map(({ text, speaker = "", start_offset, end_offset }) => ({ text, speaker, start: toSeconds(start_offset), end: toSeconds(end_offset) }));
    return { turns: toTurns(words), words };
  },

  async translate(connection, input) {
    const content = await interact(
      connection,
      {
        model: translateModelOf(connection),
        input: translationPrompt(input),
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: { type: "object", properties: { translations: { type: "array", items: { type: "string" } } }, required: ["translations"] },
        },
      },
      TIMEOUT_MS.translate,
    );
    return readText(content);
  },

  async cloneVoice(connection, { name, clip, consentClip }) {
    if (!consentClip) throw new ProviderError("Record the consent sentence too. Google does not clone a voice without it.");
    const toPart = async (file: File) => {
      const wav = await toSpeechWav(Buffer.from(await file.arrayBuffer()), MAX_CLONE_SECONDS);
      return { mime_type: "audio/wav", data: wav.toString("base64") };
    };
    const [source_audio, consent_audio] = await Promise.all([toPart(clip), toPart(consentClip)]);
    const response = await request(connection, "/voices", {
      ...jsonBody({
        store: true,
        voice: {
          model: CLONE_MODEL,
          type: "replicated",
          display_name: name,
          replicated: { source_audio, consent_audio },
        },
      }),
      timeoutMs: TIMEOUT_MS.clone,
    });
    return { id: ((await response.json()) as GoogleVoice).id, isReady: true };
  },

  async deleteVoice(connection, voiceId) {
    await request(connection, `/voices/${encodeURIComponent(voiceId)}`, { method: "DELETE" });
  },
};
