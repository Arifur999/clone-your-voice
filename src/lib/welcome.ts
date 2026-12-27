import type { TextKey } from "./i18n/text";

// The page for people who do not know the app yet.
export const WELCOME_PAGE = "/welcome";
export const LEARNING_VIDEO = `${WELCOME_PAGE}#video`;
export const SOURCE_URL = "https://github.com/Arifur999/clone-your-voice";
export const OWNER = { name: "Arifur999", url: "https://github.com/Arifur999" };

// The parts of the learning video, in their order. Where each one starts is in welcomeMedia.json.
export const CHAPTERS = [
  { id: "account", title: "Make an account" },
  { id: "app", title: "Install the Windows app" },
  { id: "studio", title: "Get VoiceStudio" },
  { id: "model", title: "Choose a voice model" },
  { id: "sample", title: "Clone your voice" },
  { id: "listen-sample", title: "Hear the result" },
  { id: "again", title: "Use it again, also from your phone" },
] satisfies { id: string; title: TextKey }[];
