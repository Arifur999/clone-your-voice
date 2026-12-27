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

const savedSchema = z.array(z.object({ provider: z.enum(PROVIDER_IDS), voiceId: z.string(), name: z.string() }));
type SavedVoice = z.output<typeof savedSchema>[number];

const savedKey = (user: User) => userKey(user, "voices.json");
const parse = (saved: unknown) => savedSchema.parse(saved ?? []);
const without = (saved: SavedVoice[], { provider, voiceId }: Omit<SavedVoice, "name">) =>
  saved.filter((item) => item.provider !== provider || item.voiceId !== voiceId);

// Saving a voice again gives it the new name.
export const saveVoice = async (user: User, voice: SavedVoice) =>
  storage.changeJson(savedKey(user), (current) => {
    const others = without(parse(current), voice);
    if (others.length >= MAX_SAVED_VOICES) {
      throw new ProviderError({ key: "You can save up to {maximum} voices. Remove one first.", values: { maximum: MAX_SAVED_VOICES } });
    }
    return [voice, ...others];
  });

export const forgetVoice = async (user: User, voice: Omit<SavedVoice, "name">) =>
  storage.changeJson(savedKey(user), (current) => without(parse(current), voice));

// Gives a provider's voices the user's own names, with the saved ones first.
export const markSaved = async (user: User, provider: ProviderId, voices: ProviderVoice[]): Promise<Voice[]> => {
  const names = new Map(
    parse(await storage.readJson(savedKey(user)))
      .filter((item) => item.provider === provider)
      .map(({ voiceId, name }) => [voiceId, name]),
  );
  const marked = voices.map((voice) => ({ ...voice, name: names.get(voice.id) ?? voice.name, isSaved: names.has(voice.id) }));
  return [...marked.filter((voice) => voice.isSaved), ...marked.filter((voice) => !voice.isSaved)];
};
