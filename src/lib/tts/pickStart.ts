import type { LanguageCode } from "@/lib/languages";
import { canSpeakWith } from "@/lib/local/modelVoices";
import type { Generation, Voice, Workspace } from "@/types/tts.types";

export interface EngineStart {
  connectionId: string;
  modelId: string;
  voiceId: string;
  language?: LanguageCode;
  speed?: number;
}

// The wanted voice, else a saved one, else another of the user's own, else any that is ready.
export const pickVoice = (voices: Voice[], wantedId: string): Voice | undefined => {
  const ready = voices.filter((voice) => voice.isReady);
  return ready.find((voice) => voice.id === wantedId) ?? ready.find((voice) => voice.isSaved) ?? ready.find((voice) => voice.isMine) ?? ready[0];
};

// Forms open with what was used last time to speak. A sound effect or a changed voice came
// from an API that cannot speak, so those are skipped.
// `wanted` is a voice that the user chose on another page.
export const pickStart = (workspaces: Workspace[], generations: Generation[], wanted?: { connectionId: string; voiceId: string }): EngineStart => {
  const isHere = (id: string) => workspaces.some(({ connection }) => connection.id === id);
  const chosen = wanted && isHere(wanted.connectionId) ? wanted : undefined;
  const last = generations.find(({ connectionId }) => (chosen ? connectionId === chosen.connectionId : isHere(connectionId)));
  const connectionId = chosen?.connectionId ?? last?.connectionId ?? workspaces[0]?.connection.id ?? "";
  const voiceId = chosen?.voiceId ?? last?.voiceId ?? "";
  const lastModel = last?.modelId ?? "";
  // The voice was wanted on another page, and the last model may not know it.
  const findOther = () => workspaces.find(({ connection }) => connection.id === connectionId)?.models.find(({ id }) => canSpeakWith(id, voiceId))?.id;
  return { connectionId, modelId: canSpeakWith(lastModel, voiceId) ? lastModel : (findOther() ?? lastModel), voiceId };
};
