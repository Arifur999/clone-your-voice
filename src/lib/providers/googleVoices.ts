import type { LanguageCode } from "@/lib/languages";

// Gemini's 30 studio voices and how Google describes each one. They speak every language.
export const GOOGLE_STUDIO_VOICES: Record<string, string> = {
  Zephyr: "Bright",
  Puck: "Upbeat",
  Charon: "Informative",
  Kore: "Firm",
  Fenrir: "Excitable",
  Leda: "Youthful",
  Orus: "Firm",
  Aoede: "Breezy",
  Callirrhoe: "Easy-going",
  Autonoe: "Bright",
  Enceladus: "Breathy",
  Iapetus: "Clear",
  Umbriel: "Easy-going",
  Algieba: "Smooth",
  Despina: "Smooth",
  Erinome: "Clear",
  Algenib: "Gravelly",
  Rasalgethi: "Informative",
  Laomedeia: "Upbeat",
  Achernar: "Soft",
  Alnilam: "Firm",
  Schedar: "Even",
  Gacrux: "Mature",
  Pulcherrima: "Forward",
  Achird: "Friendly",
  Zubenelgenubi: "Casual",
  Vindemiatrix: "Gentle",
  Sadachbia: "Lively",
  Sadaltager: "Knowledgeable",
  Sulafat: "Warm",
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
