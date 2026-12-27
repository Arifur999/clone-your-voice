import "server-only";
import type { AppText } from "@/lib/i18n/text";
import { LANGUAGE_CODES } from "@/lib/languages";
import { describeProviderError } from "@/lib/providers/providerError";
import { z } from "@/lib/zod";
import type { HelperAnswer } from "@/types/computer.types";
import type { SpeechOptions } from "@/types/tts.types";
import {
  chooseListeningRequest,
  findListeningModel,
  languagePackRequest,
  listenRequest,
  NO_LISTENING_MODEL,
  profileRequest,
  readTranslations,
  sampleFile,
  speechRequest,
  translateRequest,
  type StudioRequest,
} from "./providers/voicestudio";

// The single things that a linked computer does for a job, one after the other. Each is one
// question to VoiceStudio, and its answer may add more of them.

export const speakerSchema = z.object({ id: z.string(), name: z.string() });

const listenSchema = z.object({
  do: z.literal("listen"),
  isLastTry: z.boolean(),
  // Of a recording. Null for the sample of a new voice: a voice is made from that and what is said
  // in it, so it is written down first.
  part: z.number().nullable().default(null),
  isTimed: z.boolean().default(false),
});
const languagesSchema = { from: z.enum(LANGUAGE_CODES), to: z.enum(LANGUAGE_CODES) };

export const stepSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("speak"), voice: speakerSchema, text: z.string() }),
  listenSchema,
  z.object({ do: z.literal("find-listening-model"), listening: listenSchema.default({ do: "listen", isLastTry: false, part: null, isTimed: false }) }),
  z.object({ do: z.literal("choose-listening-model"), modelId: z.string() }),
  z.object({ do: z.literal("save-voice"), words: z.string() }),
  z.object({ do: z.literal("translate"), isLastTry: z.boolean(), ...languagesSchema, texts: z.array(z.string()) }),
  z.object({ do: z.literal("get-language-pack"), ...languagesSchema }),
]);
export type Step = z.infer<typeof stepSchema>;

export const FIRST_CLONE_STEP: Step = { do: "listen", isLastTry: false, part: null, isTimed: false };

interface StepSetup {
  options: SpeechOptions;
  // Of the voice that is made.
  name: string;
  readSound: (part: number | null) => Promise<Buffer>;
}

const partFile = (sound: Buffer) => new File([new Uint8Array(sound)], "part.mp3", { type: "audio/mpeg" });

export const toRequest = async (step: Step, { options, name, readSound }: StepSetup): Promise<StudioRequest> => {
  switch (step.do) {
    case "speak":
      // FLAC loses nothing and is half the size of WAV.
      return speechRequest({ ...options, text: step.text, voiceId: step.voice.id }, "flac");
    case "listen": {
      const sound = await readSound(step.part);
      return listenRequest({ audio: step.part === null ? sampleFile(sound) : partFile(sound), language: options.language, isTimed: step.isTimed });
    }
    case "find-listening-model":
      return { path: "/models" };
    case "choose-listening-model":
      return chooseListeningRequest(step.modelId);
    case "save-voice":
      return profileRequest({ name, sample: await readSound(null), words: step.words });
    case "translate":
      return translateRequest(step);
    case "get-language-pack":
      return languagePackRequest(step);
  }
};

const parseBody = ({ body }: HelperAnswer): unknown => JSON.parse(body.toString("utf8"));
const profileSchema = z.object({ id: z.string().min(1).max(200) });

const timed = { start: z.number(), end: z.number() };
// Saved as the output of a step that listens.
export const transcriptSchema = z.object({
  text: z.string(),
  words: z.array(z.object({ word: z.string(), ...timed })).nullish().transform((words) => words ?? []),
  segments: z.array(z.object({ text: z.string(), ...timed })).nullish().transform((segments) => segments ?? []),
});

const describeFailure = ({ status, problem, body }: HelperAnswer): AppText => {
  if (problem === "timeout") return { key: "{api} took too long to answer.", values: { api: "VoiceStudio" } };
  if (problem === "too-large") return "One part of the audio was too big to send. Use shorter sentences.";
  if (problem === "not-allowed") return "The app on your computer is too old for this. Get the newest one on the page On your computer.";
  if (!status) return "VoiceStudio stopped while it was working. Its model may be too big for this computer.";
  let details: unknown = null;
  try {
    details = JSON.parse(body.toString("utf8"));
  } catch {
    // Not every error comes with an explanation.
  }
  return describeProviderError("VoiceStudio", status, details, true);
};

interface StepResult {
  // What has to be done right after it.
  next?: Step[];
  // Of the voice that was made.
  voiceId?: string;
  // What has to be kept until the job is done. Audio is not in here, because it is converted first.
  output?: unknown;
}

export const readAnswer = (step: Step, answer: HelperAnswer): StepResult | { problem: AppText } => {
  const isMissing = answer.status === 409;
  if (step.do === "listen" && isMissing) {
    // The model that is chosen there is not downloaded, but another one may be.
    return step.isLastTry ? { problem: NO_LISTENING_MODEL } : { next: [{ do: "find-listening-model", listening: step }] };
  }
  if (step.do === "translate" && isMissing && !step.isLastTry) {
    return { next: [{ do: "get-language-pack", from: step.from, to: step.to }, { ...step, isLastTry: true }] };
  }
  if (step.do === "get-language-pack" && answer.status >= 500) return { problem: "Your computer could not download the language pack. Check its internet connection." };
  if (answer.status < 200 || answer.status > 299) return { problem: describeFailure(answer) };

  switch (step.do) {
    case "listen": {
      const transcript = transcriptSchema.parse(parseBody(answer));
      if (step.part !== null) return { output: transcript };
      const words = transcript.text.trim();
      return words ? { next: [{ do: "save-voice", words }] } : { problem: "No speech was found in that audio" };
    }
    case "find-listening-model": {
      const modelId = findListeningModel(parseBody(answer));
      if (!modelId) return { problem: NO_LISTENING_MODEL };
      return { next: [{ do: "choose-listening-model", modelId }, { ...step.listening, isLastTry: true }] };
    }
    case "save-voice":
      return { voiceId: profileSchema.parse(parseBody(answer)).id };
    case "translate":
      return { output: readTranslations(parseBody(answer), step.texts.length) };
    case "speak":
    case "choose-listening-model":
    case "get-language-pack":
      return {};
  }
};
