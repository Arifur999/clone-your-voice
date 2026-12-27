import "server-only";
import type { TextKey } from "@/lib/i18n/text";
import { LANGUAGE_CODES } from "@/lib/languages";
import { SPEED } from "@/lib/limits";
import { getModels } from "@/lib/providers/catalog";
import { z } from "@/lib/zod";
import type { Connection, SpeechOptions, Voice } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { connectComputer, readComputerWorkspace } from "./computerStudio.services";
import { getConnection, listVoices } from "./connections.services";
import { ProviderError } from "./providers";

// What every form with a speaking voice sends. Speed arrives as text from a FormData.
export const speechSetupSchema = z.object({
  connectionId: z.uuid("Choose an API first." satisfies TextKey),
  modelId: z.string().min(1, "Choose a model first." satisfies TextKey),
  language: z.enum(LANGUAGE_CODES),
  speed: z.coerce.number().min(SPEED.min).max(SPEED.max),
});
export const voiceIdSchema = z.string().min(1, "Choose a voice first." satisfies TextKey);

interface SpeechSetup {
  connection: Connection;
  options: SpeechOptions;
  // What the app still has to do to the speed, because the model cannot. 1 changes nothing.
  tempo: number;
  // In the order of the ids.
  voices: Voice[];
}

const findSpeaker = async (user: User, connectionId: string) => {
  const linked = await connectComputer(user);
  if (linked?.id === connectionId) return { connection: linked, voices: (await readComputerWorkspace(user))?.voices ?? [] };
  const connection = await getConnection(user, connectionId);
  return { connection, voices: await listVoices(user, connection) };
};

// Checks that the chosen API, model and voices still exist before anything is paid for.
export const loadSpeechSetup = async (
  user: User,
  { connectionId, modelId, language, speed }: z.output<typeof speechSetupSchema>,
  voiceIds: string[],
): Promise<SpeechSetup> => {
  const { connection, voices: known } = await findSpeaker(user, connectionId);
  const model = getModels(connection, "speak").find((item) => item.id === modelId);
  if (!model) throw new ProviderError("That model is no longer in API settings. Reload the page and choose another.");

  const available = new Map(known.map((voice) => [voice.id, voice]));
  const voices = voiceIds.map((id) => {
    const voice = available.get(id);
    if (!voice) {
      throw new ProviderError({
        key: "A chosen voice is not in {api}. If you just cloned it, try again in a minute. If you deleted it, reload the page.",
        values: { api: connection.name },
      });
    }
    return voice;
  });
  const [modelSpeed, tempo] = model.hasSpeed ? [speed, 1] : [SPEED.normal, speed];
  return { connection, options: { modelId, language, speed: modelSpeed }, tempo, voices };
};
