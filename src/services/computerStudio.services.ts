import "server-only";
import { VOICE_STUDIO } from "@/lib/local/models";
import { getModels } from "@/lib/providers/catalog";
import { z } from "@/lib/zod";
import type { ComputerView } from "@/types/computer.types";
import type { Connection, ProviderVoice, Workspace } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { askComputer } from "./computerCalls.services";
import { readQueue } from "./computerSpeech.services";
import { toPublic } from "./connections.services";
import { findComputer, isOnline, recordLists, type SavedComputer } from "./linkedComputer.services";
import { DESCRIBED_PROVIDER_VOICES } from "./providers/voicestudio";
import { markSaved } from "./savedVoices.services";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// A linked computer as something that speaks. Its voices and models are remembered here, so the
// screen can offer them while the computer sleeps.

const PROVIDER = "voicestudio";
const FRESH_MS = 10 * 60_000;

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
const readLists = async (user: User) => toLists(await storage.readJson(listsKey(user)));

export const saveLists = async (user: User, ready: string[], voices: ProviderVoice[]) => {
  await storage.changeJson(listsKey(user), (saved): Lists => {
    const known = toLists(saved).models.filter((id) => ready.includes(id));
    // The samples are on the computer, which the browser cannot reach.
    return { models: [...known, ...ready.filter((id) => !known.includes(id))], voices: voices.map((voice) => ({ ...voice, previewUrl: null })) };
  });
  // Without a model it is asked again the next time, because one may be added on the computer itself.
  if (ready.length > 0) await recordLists(user);
};

export const putModelFirst = async (user: User, modelId: string) =>
  storage.changeJson(listsKey(user), (saved): Lists => {
    const lists = toLists(saved);
    return { ...lists, models: [modelId, ...lists.models.filter((id) => id !== modelId)] };
  });

const toConnection = (user: User, { id, name }: SavedComputer, models: string[]): Connection => ({
  id,
  name,
  provider: PROVIDER,
  baseUrl: VOICE_STUDIO.url,
  apiKey: "",
  models,
  voices: [],
  transcribeModel: "",
  translateModel: "",
  isLocalAllowed: false,
  relay: async (path, request) => askComputer(user, path, request),
});

// Null when the user has not linked a computer.
export const connectComputer = async (user: User): Promise<Connection | null> => {
  const [computer, lists] = await Promise.all([findComputer(user), readLists(user)]);
  return computer && toConnection(user, computer, lists.models);
};

export const readComputerView = async (user: User): Promise<ComputerView | null> => {
  const [computer, jobs] = await Promise.all([findComputer(user), readQueue(user)]);
  if (!computer) return null;
  const at = Date.now();
  const { id, name, studio, facts, listedAt } = computer;
  return { at, id, name, isOnline: isOnline(computer), studio, facts, jobs, hasFreshLists: listedAt > at - FRESH_MS };
};

export const readComputerWorkspace = async (user: User): Promise<Workspace | null> => {
  const [computer, connection, { voices }] = await Promise.all([readComputerView(user), connectComputer(user), readLists(user)]);
  if (!computer || !connection) return null;
  // Only what is really on that computer.
  const models = getModels(connection, "speak").filter(({ id }) => connection.models.includes(id));
  return { connection: toPublic(connection), models, voices: await markSaved(user, PROVIDER, voices), error: null, computer };
};
