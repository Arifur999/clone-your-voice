import type { AppText } from "./i18n/text";

// What everybody has to agree to before they use the app. When its meaning changes, raise the
// version: the app then asks every user again.
export const TERMS_VERSION = 1;
export const TERMS_DATE = "2026-12-27";

export const TERMS_PAGE = "/terms";
export const AGREE_PAGE = "/agree";
export const QUESTIONS_URL = "https://github.com/Arifur999/clone-your-voice/issues";

export const TERMS: { title: AppText; points: AppText[] }[] = [
  {
    title: "Voices",
    points: [
      "Only clone your own voice, or the voice of somebody who has clearly allowed it.",
      "Do not use a voice to deceive people, to pretend to be somebody else, to threaten or harass anybody, or for anything that is against the law.",
      "When people could take it for a real recording, say that a computer made the voice.",
      "Only give the app recordings, videos and texts that you may use. You are responsible for what you make with them.",
    ],
  },
  {
    title: "Voice models and voice APIs",
    points: [
      "Every voice model and every voice API has terms of its own, and those count for you too. OmniVoice, the free model that speaks Bangla, may not be used to earn money.",
      "A voice API gets the text or the recording that you send with your key, and may charge you for it. This app itself never charges anything.",
    ],
  },
  {
    title: "What is saved",
    points: [
      "Your name, your API keys (encrypted), and your password only as a code that cannot be turned back into it.",
      "The audio and video you made with their texts, what your computer wrote down from recordings, your list of voices, and the voice samples that you chose to keep.",
      "Any other recording is deleted within two days after the work with it is done, or together with the lines that you still check for a dub.",
      "Of a computer you connected: its name, system, processor, memory, graphics card and free space, the version of the app on it, its lists of voices and models, and the names of the folders you chose.",
      "Your internet address for about a day, to stop people who guess passwords. It is deleted when the next person signs in after that.",
      "Two cookies: one keeps you signed in, the other remembers your language. There are no ads, and nobody is followed.",
    ],
  },
  {
    title: "Who can see it",
    points: [
      "No other user can see your voices, audio and API keys, or reach your computer.",
      "Online, everything is stored with the companies Vercel and Neon, in Singapore. The person who runs this app could technically reach what is saved.",
    ],
  },
  {
    title: "Deleting",
    points: [
      "You can delete your audio, voices, samples and API keys yourself at any time.",
      "The owner of this app deletes your whole account when you ask for it, with everything that is saved in it. Voices that you cloned at a voice API stay in your account there.",
    ],
  },
  {
    title: "Good to know",
    points: [
      "The app is free and comes without any guarantee. Something can go wrong, and the app can change or stop at any time. Download what you want to keep.",
      "If you are under 18, ask a parent or guardian first.",
      "An account that breaks these rules can be deleted.",
      "When the rules change, the app asks you again.",
    ],
  },
];
