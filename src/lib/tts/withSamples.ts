import type { Generation, Workspace } from "@/types/tts.types";

// By voice id. The newest audio is first in the list, so it is the one that stays.
export const findLastAudios = (generations: Generation[]): Record<string, string> =>
  Object.fromEntries(generations.filter(({ kind }) => kind === "speech").map(({ voiceId, id }) => [voiceId, id]).reverse());

// A voice that comes without a sample, such as a clone, plays the last audio made with it.
export const withSamples = (workspaces: Workspace[], generations: Generation[]): Workspace[] => {
  const lastAudio = findLastAudios(generations);
  return workspaces.map((workspace) => ({
    ...workspace,
    voices: workspace.voices.map((voice) => {
      const lastId = voice.previewUrl ? undefined : lastAudio[voice.id];
      return lastId ? { ...voice, previewUrl: `/api/audio/${lastId}` } : voice;
    }),
  }));
};
