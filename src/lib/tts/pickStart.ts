import type { Generation, Voice, Workspace } from "@/types/tts.types";

export interface EngineStart {
  connectionId: string;
  modelId: string;
  voiceId: string;
}

// The wanted voice, else one of the user's own, else any voice that is ready.
export const pickVoice = (voices: Voice[], wantedId: string): Voice | undefined => {
  const ready = voices.filter((voice) => voice.isReady);
  return ready.find((voice) => voice.id === wantedId) ?? ready.find((voice) => voice.isMine) ?? ready[0];
};

// Forms open with what was used last time to speak. A sound effect or a changed voice came
// from an API that cannot speak, so those are skipped.
export const pickStart = (workspaces: Workspace[], generations: Generation[]): EngineStart => {
  const last = generations.find(({ connectionId }) => workspaces.some(({ connection }) => connection.id === connectionId));
  return {
    connectionId: last?.connectionId ?? workspaces[0]?.connection.id ?? "",
    modelId: last?.modelId ?? "",
    voiceId: last?.voiceId ?? "",
  };
};
