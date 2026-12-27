import "server-only";
import { translationPrompt } from "@/lib/dub/translation";
import type { Connection, TimedText } from "@/types/tts.types";
import { callProvider, jsonBody, ProviderError, readAudio, TIMEOUT_MS } from "./http";
import type { SpeechProvider, TranscribeInput } from "./provider.types";
import { singleSpeaker, type SpokenWord } from "./singleSpeaker";

interface OpenAiTranscript {
  text: string;
  words?: SpokenWord[];
  segments?: Omit<TimedText, "speaker">[];
}

export const transcriptForm = (model: string, { audio, language }: TranscribeInput, options: Record<string, string> = {}) => {
  const form = new FormData();
  form.set("file", audio);
  form.set("model", model);
  form.set("language", language);
  for (const [name, value] of Object.entries(options)) form.set(name, value);
  return form;
};

const requestTranscript = async (connection: Connection, input: TranscribeInput, options?: Record<string, string>) => {
  if (!connection.transcribeModel) {
    throw new ProviderError({ key: "Add a speech-to-text model to {api} in API settings first.", values: { api: connection.name } });
  }
  const response = await callProvider(connection, "/audio/transcriptions", {
    method: "POST",
    body: transcriptForm(connection.transcribeModel, input, options),
    timeoutMs: TIMEOUT_MS.transcribe,
  });
  return (await response.json()) as OpenAiTranscript;
};

// The /audio/speech format that OpenAI started and many hosted and local servers copy.
export const openaiCompatibleProvider: SpeechProvider = {
  async check(connection) {
    try {
      await callProvider(connection, "/models");
    } catch (error) {
      // Some small servers have no model list. An answer still proves the address works.
      const hasNoModelList = error instanceof ProviderError && (error.httpStatus === 404 || error.httpStatus === 405);
      if (!hasNoModelList) throw error;
    }
  },

  async listVoices(connection) {
    return connection.voices.map((name) => ({ id: name, name, isMine: false, isReady: true, gender: null, previewUrl: null }));
  },

  async synthesize(connection, { text, voiceId, modelId, speed }) {
    const response = await callProvider(connection, "/audio/speech", {
      ...jsonBody({ model: modelId, input: text, voice: voiceId, response_format: "mp3", ...(speed !== 1 && { speed }) }),
      timeoutMs: TIMEOUT_MS.speech,
    });
    return readAudio(response);
  },

  async transcribe(connection, input) {
    return (await requestTranscript(connection, input)).text;
  },

  async transcribeTimed(connection, input) {
    const { text, words, segments } = await requestTranscript(connection, input, {
      response_format: "verbose_json",
      "timestamp_granularities[]": "word",
    });
    if (words?.length) return singleSpeaker(text, words);
    // Some servers only time whole sentences.
    if (segments?.length) return { turns: segments.map((segment) => ({ ...segment, speaker: "" })), words: [] };
    throw new ProviderError({
      key: "{api} did not say when each word was spoken, which dubbing needs. Choose another API.",
      values: { api: connection.name },
    });
  },

  async translate(connection, input) {
    if (!connection.translateModel) {
      throw new ProviderError({ key: "Add a translation model to {api} in API settings first.", values: { api: connection.name } });
    }
    const response = await callProvider(connection, "/chat/completions", {
      ...jsonBody({
        model: connection.translateModel,
        messages: [{ role: "user", content: translationPrompt(input) }],
        response_format: { type: "json_object" },
      }),
      timeoutMs: TIMEOUT_MS.translate,
    });
    const { choices } = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    return choices?.[0]?.message?.content ?? "";
  },
};
