import "server-only";
import { z } from "@/lib/zod";
import type { ProviderVoice } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { recordLists } from "./linkedComputer.services";
import { DESCRIBED_PROVIDER_VOICES } from "./providers/voicestudio";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// The voices and models of a linked computer, remembered so that the screen can offer them while
// it sleeps.

const listsSchema = z.object({
  // The model that was chosen last comes first.
  models: z.array(z.string()),
  voices: z.array(
    z.object({ id: z.string(), name: z.string(), isMine: z.boolean(), isReady: z.boolean(), gender: z.enum(["male", "female"]).nullable(), previewUrl: z.string().nullable() }),
  ),
});
type Lists = z.infer<typeof listsSchema>;

const listsKey = (user: User) => userKey(user, "computer-lists.json");
const toLists = (saved: unknown): Lists => listsSchema.safeParse(saved).data ?? { models: [], voices: DESCRIBED_PROVIDER_VOICES };
export const readLists = async (user: User) => toLists(await storage.readJson(listsKey(user)));

const changeLists = async (user: User, change: (lists: Lists) => Lists) => storage.changeJson(listsKey(user), (saved) => change(toLists(saved)));

interface NewLists {
  // The models that are downloaded.
  ready: string[];
  voices: ProviderVoice[];
  // True when it has a speech-to-text model.
  canListen: boolean;
}

export const saveLists = async (user: User, { ready, voices, canListen }: NewLists) => {
  await changeLists(user, (lists) => {
    const known = lists.models.filter((id) => ready.includes(id));
    // The samples are on the computer, which the browser cannot reach.
    return { models: [...known, ...ready.filter((id) => !known.includes(id))], voices: voices.map((voice) => ({ ...voice, previewUrl: null })) };
  });
  // Without a model it is asked again the next time, because one may be added on the computer itself.
  await recordLists(user, { canListen, isFresh: ready.length > 0 });
};

export const putModelFirst = async (user: User, modelId: string) =>
  changeLists(user, (lists) => ({ ...lists, models: [modelId, ...lists.models.filter((id) => id !== modelId)] }));

export const removeModels = async (user: User, gone: string[]) => changeLists(user, (lists) => ({ ...lists, models: lists.models.filter((id) => !gone.includes(id)) }));

const without = (voices: Lists["voices"], voiceId: string) => voices.filter(({ id }) => id !== voiceId);

export const addClonedVoice = async (user: User, { id, name }: Pick<ProviderVoice, "id" | "name">) =>
  changeLists(user, (lists) => ({ ...lists, voices: [{ id, name, isMine: true, isReady: true, gender: null, previewUrl: null }, ...without(lists.voices, id)] }));

export const removeVoice = async (user: User, voiceId: string) => changeLists(user, (lists) => ({ ...lists, voices: without(lists.voices, voiceId) }));
