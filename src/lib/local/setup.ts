import type { AppText } from "@/lib/i18n/text";

// Setting up a computer, one page for each step, so there is only one thing to do at a time.

export const SETUP_STEPS = {
  link: {
    href: "/local/link",
    label: "Computer",
    title: "Link your computer",
    description: "Install the app Voice TTS on the computer once. After that you do everything from here, also from your phone.",
  },
  studio: {
    href: "/local/studio",
    label: "VoiceStudio",
    title: "Get VoiceStudio",
    description: "The free program that runs the voice models. You do not have to open it, this website uses it for you.",
  },
  model: {
    href: "/local/model",
    label: "Voice model",
    title: "Choose a voice model",
    description: "It speaks your text. The best one for your computer is suggested, and you can take any other.",
  },
  listening: {
    href: "/local/listening",
    label: "Cloning",
    title: "Get ready to clone",
    description: "One more model, which writes down what is said in a recording. Cloning, speech to text and dubbing need it.",
  },
  files: {
    href: "/local/files",
    label: "Files",
    title: "Files on your computer",
    description: "Choose a folder on the computer once. Then you can open its sound and video from here, also from your phone.",
  },
} as const satisfies Record<string, { href: string; label: AppText; title: AppText; description: AppText }>;

export type SetupStepId = keyof typeof SETUP_STEPS;

export interface SetupStep {
  id: SetupStepId;
  isDone: boolean;
}

// Everything works without it.
export const isOptional = (id: SetupStepId) => id === "files";

export const findNextStep = (steps: SetupStep[]) => steps.find(({ id, isDone }) => !isDone && !isOptional(id));
