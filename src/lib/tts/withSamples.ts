import type { Generation, Workspace } from "@/types/tts.types";

export const findLastAudio = (generations: Generation[], voiceId: string) => generations.find((audio) => audio.kind === "speech" && audio.voiceId === voiceId)?.id;

// A voice that comes without a sample, such as a clone, plays the last audio made with it.
export const withSamples = (workspaces: Workspace[], generations: Generation[]): Workspace[] =>
  workspaces.map((workspace) => ({
    ...workspace,
    voices: workspace.voices.map((voice) => {
      const lastId = voice.previewUrl ? undefined : findLastAudio(generations, voice.id);
      return lastId ? { ...voice, previewUrl: `/api/audio/${lastId}` } : voice;
    }),
  }));
