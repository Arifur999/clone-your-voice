import "server-only";
import type { ProviderId } from "@/lib/providers/catalog";
import { PROVIDER_IDS } from "@/lib/providers/catalog";
import { z } from "@/lib/zod";
import type { ProviderVoice, Voice } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { ProviderError } from "./providers/http";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// The cloned voices a user wants to keep at hand, in voices.json, under the name they chose. The
// voice itself stays at the provider. It is kept per provider and not per connection, so it is
// still there after an API is removed and added again.

const MAX_SAVED_VOICES = 100;

const savedSchema = z.array(z.object({ provider: z.enum(PROVIDER_IDS), voiceId: z.string(), name: z.string(), sampleId: z.string().nullable().default(null) }));
type SavedVoice = z.output<typeof savedSchema>[number];
type VoiceKey = Pick<SavedVoice, "provider" | "voiceId">;

const savedKey = (user: User) => userKey(user, "voices.json");
const parse = (saved: unknown) => savedSchema.parse(saved ?? []);
const isSame = (a: VoiceKey, b: VoiceKey) => a.provider === b.provider && a.voiceId === b.voiceId;
const without = (saved: SavedVoice[], voice: VoiceKey) => saved.filter((item) => !isSame(item, voice));

// Saving a voice again gives it the new name.
export const saveVoice = async (user: User, voice: VoiceKey & { name: string; sampleId?: string }) =>
  storage.changeJson(savedKey(user), (current) => {
    const saved = parse(current);
    const others = without(saved, voice);
    const sampleId = voice.sampleId ?? saved.find((item) => isSame(item, voice))?.sampleId ?? null;
    // The voice of a kept sample does not count. When it is forgotten, the next text pays for
    // cloning it again.
    if (!sampleId && others.filter((item) => !item.sampleId).length >= MAX_SAVED_VOICES) {
      throw new ProviderError({ key: "You can save up to {maximum} voices. Remove one first.", values: { maximum: MAX_SAVED_VOICES } });
    }
    return [{ ...voice, sampleId }, ...others];
  });

export const forgetVoice = async (user: User, voice: VoiceKey) =>
  storage.changeJson(savedKey(user), (current) => without(parse(current), voice));

// Gives a provider's voices the user's own names, with the saved ones first.
export const markSaved = async (user: User, provider: ProviderId, voices: ProviderVoice[]): Promise<Voice[]> => {
  const saved = new Map(
    parse(await storage.readJson(savedKey(user)))
      .filter((item) => item.provider === provider)
      .map((item) => [item.voiceId, item]),
  );
  const marked = voices.map((voice): Voice => {
    const own = saved.get(voice.id);
    return { ...voice, name: own?.name ?? voice.name, isSaved: own !== undefined, sampleId: own?.sampleId ?? null };
  });
  return [...marked.filter((voice) => voice.isSaved), ...marked.filter((voice) => !voice.isSaved)];
};
