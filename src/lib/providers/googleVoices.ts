import type { LanguageCode } from "@/lib/languages";
import type { Gender } from "@/types/tts.types";

// Gemini's 30 studio voices and how Google describes each one. They speak every language. Who is
// a man and who a woman comes from https://docs.cloud.google.com/text-to-speech/docs/chirp3-hd,
// where the same voices are listed.
export const GOOGLE_STUDIO_VOICES: Record<Gender, Record<string, string>> = {
  male: {
    Puck: "Upbeat",
    Charon: "Informative",
    Fenrir: "Excitable",
    Orus: "Firm",
    Enceladus: "Breathy",
    Iapetus: "Clear",
    Umbriel: "Easy-going",
    Algieba: "Smooth",
    Algenib: "Gravelly",
    Rasalgethi: "Informative",
    Alnilam: "Firm",
    Schedar: "Even",
    Achird: "Friendly",
    Zubenelgenubi: "Casual",
    Sadachbia: "Lively",
    Sadaltager: "Knowledgeable",
  },
  female: {
    Zephyr: "Bright",
    Kore: "Firm",
    Leda: "Youthful",
    Aoede: "Breezy",
    Callirrhoe: "Easy-going",
    Autonoe: "Bright",
    Despina: "Smooth",
    Erinome: "Clear",
    Laomedeia: "Upbeat",
    Achernar: "Soft",
    Gacrux: "Mature",
    Pulcherrima: "Forward",
    Vindemiatrix: "Gentle",
    Sulafat: "Warm",
  },
};

// The samples on that same page. The API itself has none, and making one would use the user's limit.
export const studioSampleUrl = (name: string) => {
  // Google wrote this one file name wrong.
  const fileName = name === "Aoede" ? "aoeda" : name.toLowerCase();
  return `https://docs.cloud.google.com/static/text-to-speech/docs/audio/chirp3-hd-${fileName}.wav`;
};

// Google only clones a voice after the same person reads this exact sentence aloud. The words
// come from https://ai.google.dev/gemini-api/docs/voice-replication and must not be changed.
// Google has no Urdu version, so Urdu speakers read the English one.
const ENGLISH_CONSENT = "I am the owner of this voice and I consent to Google using this voice to create a synthetic voice model.";
export const GOOGLE_CONSENT: Record<LanguageCode, string> = {
  bn: "আমি এই ভয়েসের মালিক এবং আমি একটি সিন্থেটিক ভয়েস মডেল তৈরি করতে এই ভয়েস ব্যবহার করে Google-এর সাথে সম্মতি দিচ্ছি।",
  en: ENGLISH_CONSENT,
  hi: "मैं इस आवाज का मालिक हूं और मैं सिंथेटिक आवाज मॉडल बनाने के लिए Google को इस आवाज का उपयोग करने की सहमति देता हूं",
  ur: ENGLISH_CONSENT,
  ar: "أنا مالك هذا الصوت وأوافق على أن تستخدم Google هذا الصوت لإنشاء نموذج صوتي اصطناعي.",
};
