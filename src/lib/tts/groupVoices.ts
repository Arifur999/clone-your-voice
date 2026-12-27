import type { TextKey } from "@/lib/i18n/text";
import type { Voice } from "@/types/tts.types";

const groupOf = ({ isSaved, isMine, gender }: Voice): TextKey => {
  if (isSaved) return "Saved voices";
  if (isMine) return "My voices";
  if (gender === "male") return "Male voices";
  return gender === "female" ? "Female voices" : "Other voices";
};

const ORDER = ["Saved voices", "My voices", "Male voices", "Female voices", "Other voices"] as const satisfies TextKey[];

// How a list of voices is divided on the screen. Empty groups are left out.
export const groupVoices = (voices: Voice[]) =>
  ORDER.map((label) => ({ label, voices: voices.filter((voice) => groupOf(voice) === label) })).filter((group) => group.voices.length > 0);
