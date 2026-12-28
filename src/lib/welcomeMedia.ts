import type { UiLanguage } from "./i18n/language";
import media from "./welcomeMedia.json";

// What is known about the recordings and the learning video in public/learn.
interface Clip {
  seconds: number;
  text: string;
  // How loud it is from start to end, from 0 to 1.
  peaks: number[];
}

interface WelcomeMedia {
  sample: Clip;
  clone: Clip;
  // At which second each part of the video starts, by the id in CHAPTERS.
  chapters: Record<string, number>;
}

export const WELCOME_MEDIA: Record<UiLanguage, WelcomeMedia> = media;
