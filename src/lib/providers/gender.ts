import type { Gender } from "@/types/tts.types";

const GENDERS: Record<string, Gender> = { male: "male", masculine: "male", female: "female", feminine: "female" };

// Providers say it in a field of its own or somewhere in a list of tags. Null when they do not.
export const readGender = (words: (string | null | undefined)[]): Gender | null =>
  words.map((word) => GENDERS[word?.toLowerCase() ?? ""]).find((gender) => gender !== undefined) ?? null;
