import "server-only";
import type { AppText } from "@/lib/i18n/text";
import { describeProviderError } from "@/lib/providers/providerError";
import { z } from "@/lib/zod";
import type { HelperAnswer } from "@/types/computer.types";
import type { SpeechOptions } from "@/types/tts.types";
import { chooseListeningRequest, findListeningModel, listenRequest, NO_LISTENING_MODEL, profileRequest, speechRequest, type StudioRequest } from "./providers/voicestudio";

// The single things that a linked computer does for a text or a new voice, one after the other.
// Each is one question to VoiceStudio, and its answer may add more of them.

export const speakerSchema = z.object({ id: z.string(), name: z.string() });

export const stepSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("speak"), voice: speakerSchema, text: z.string() }),
  // A voice is made from a sample and what is said in it, so that is written down first.
  z.object({ do: z.literal("listen"), isLastTry: z.boolean() }),
  z.object({ do: z.literal("find-listening-model") }),
  z.object({ do: z.literal("choose-listening-model"), modelId: z.string() }),
  z.object({ do: z.literal("save-voice"), words: z.string() }),
]);
export type Step = z.infer<typeof stepSchema>;

export const FIRST_CLONE_STEP: Step = { do: "listen", isLastTry: false };

interface StepSetup {
  options: SpeechOptions;
  // Of the voice that is made.
  name: string;
  readSample: () => Promise<Buffer>;
}

export const toRequest = async (step: Step, { options, name, readSample }: StepSetup): Promise<StudioRequest> => {
  switch (step.do) {
    case "speak":
      // FLAC loses nothing and is half the size of WAV.
      return speechRequest({ ...options, text: step.text, voiceId: step.voice.id }, "flac");
    case "listen":
      return listenRequest(await readSample(), options.language);
    case "find-listening-model":
      return { path: "/models" };
    case "choose-listening-model":
      return chooseListeningRequest(step.modelId);
    case "save-voice":
      return profileRequest({ name, sample: await readSample(), words: step.words });
  }
};

const readJson = <T extends z.ZodType>(schema: T, { body }: HelperAnswer) => schema.parse(JSON.parse(body.toString("utf8")));
const transcriptSchema = z.object({ text: z.string() });
const profileSchema = z.object({ id: z.string().min(1).max(200) });

const describeFailure = ({ status, problem, body }: HelperAnswer): AppText => {
  if (problem === "timeout") return { key: "{api} took too long to answer.", values: { api: "VoiceStudio" } };
  if (problem === "too-large") return "One part of the audio was too big to send. Use shorter sentences.";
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
}

export const readAnswer = (step: Step, answer: HelperAnswer): StepResult | { problem: AppText } => {
  if (step.do === "listen" && answer.status === 409) {
    // The model that is chosen there is not downloaded, but another one may be.
    return step.isLastTry ? { problem: NO_LISTENING_MODEL } : { next: [{ do: "find-listening-model" }] };
  }
  if (answer.status < 200 || answer.status > 299) return { problem: describeFailure(answer) };

  switch (step.do) {
    case "listen": {
      const words = readJson(transcriptSchema, answer).text.trim();
      return words ? { next: [{ do: "save-voice", words }] } : { problem: "No speech was found in that audio" };
    }
    case "find-listening-model": {
      const modelId = findListeningModel(JSON.parse(answer.body.toString("utf8")));
      if (!modelId) return { problem: NO_LISTENING_MODEL };
      return { next: [{ do: "choose-listening-model", modelId }, { do: "listen", isLastTry: true }] };
    }
    case "save-voice":
      return { voiceId: readJson(profileSchema, answer).id };
    case "speak":
    case "choose-listening-model":
      return {};
  }
};
