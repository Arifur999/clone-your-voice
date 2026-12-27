import type { Generation, Workspace } from "@/types/tts.types";

// A voice that comes without a sample, such as a clone, plays the last audio made with it.
export const withSamples = (workspaces: Workspace[], generations: Generation[]): Workspace[] =>
  workspaces.map((workspace) => ({
    ...workspace,
    voices: workspace.voices.map((voice) => {
      const last = voice.previewUrl ? undefined : generations.find(({ kind, voiceId }) => kind === "speech" && voiceId === voice.id);
      return last ? { ...voice, previewUrl: `/api/audio/${last.id}` } : voice;
    }),
  }));
