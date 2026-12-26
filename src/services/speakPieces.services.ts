import "server-only";
import type { AppText } from "@/lib/i18n/text";
import { IS_CLOUD } from "@/lib/limits";
import type { Connection, SpeechOptions, Voice } from "@/types/tts.types";
import { ProviderError, providerMethod } from "./providers";

const WAIT_MS = 20_000;
const MAX_WAITS = 4;
// Vercel ends every request after 5 minutes, and with it everything that is not saved yet. No
// new piece starts after this, which leaves time for the last one, the mixing and the saving.
const MAX_MS = IS_CLOUD ? 150_000 : Infinity;
const OUT_OF_TIME: AppText = "This took as long as one job may take here. Make the rest separately.";

export interface SpokenLine {
  voice: Voice;
  text: string;
}

// Free plans allow only a few requests a minute, which a long text or a dub soon reaches. A
// request refused for that reason (429) is not charged, so it is the only one that is repeated.
const speakWhenAllowed = async (speak: () => Promise<Buffer>, endsAt: number): Promise<Buffer> => {
  for (let waits = 0; ; waits += 1) {
    try {
      return await speak();
    } catch (error) {
      const isTooFast = error instanceof ProviderError && error.httpStatus === 429;
      if (!isTooFast || waits === MAX_WAITS || Date.now() + WAIT_MS > endsAt) throw error;
      await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
    }
  }
};

interface SpokenPieces {
  audio: Buffer[];
  // Why it stopped early. Null when every piece was spoken.
  stoppedBy: AppText | null;
}

// Pieces run one after another, which stays inside every plan's limit on parallel requests.
// If one fails, the finished pieces are returned anyway because they are already paid for.
export const speakPieces = async (connection: Connection, options: SpeechOptions, pieces: SpokenLine[]): Promise<SpokenPieces> => {
  const synthesize = providerMethod(connection, "synthesize");
  const audio: Buffer[] = [];
  const endsAt = Date.now() + MAX_MS;

  for (const { voice, text } of pieces) {
    if (Date.now() > endsAt) return { audio, stoppedBy: OUT_OF_TIME };
    const speak = async () => synthesize(connection, { ...options, text, voiceId: voice.id });
    try {
      // When even the first piece is refused the plan is probably used up, so say so at once.
      audio.push(audio.length === 0 ? await speak() : await speakWhenAllowed(speak, endsAt));
    } catch (error) {
      if (audio.length === 0 || !(error instanceof ProviderError)) throw error;
      return { audio, stoppedBy: error.text };
    }
  }
  return { audio, stoppedBy: null };
};
