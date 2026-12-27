import "server-only";
import { isOldHelper } from "@/lib/computer/helperVersion";
import { VOICE_STUDIO } from "@/lib/local/models";
import { getModels } from "@/lib/providers/catalog";
import type { ComputerView } from "@/types/computer.types";
import type { Connection, Workspace } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { askComputer } from "./computerCalls.services";
import { readLists } from "./computerLists.services";
import { readQueue } from "./computerSpeech.services";
import { getConnection, listWorkspaces, toPublic } from "./connections.services";
import { findComputer, INSTALL_BEGINS, isOnline, type SavedComputer } from "./linkedComputer.services";
import { markSaved } from "./savedVoices.services";

// A linked computer as something that speaks, next to the user's APIs.

const PROVIDER = "voicestudio";
const FRESH_MS = 10 * 60_000;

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

// One of the user's APIs, or the computer they linked.
export const getSpeaker = async (user: User, id: string): Promise<Connection> => {
  const linked = await connectComputer(user);
  return linked?.id === id ? linked : getConnection(user, id);
};

export const readComputerView = async (user: User): Promise<ComputerView | null> => {
  const [computer, jobs] = await Promise.all([findComputer(user), readQueue(user)]);
  if (!computer) return null;
  const at = Date.now();
  const { id, name, studio, facts, listedAt, canListen, folders, version, command, install } = computer;
  return {
    at,
    id,
    name,
    isOnline: isOnline(computer),
    studio,
    facts,
    jobs,
    hasFreshLists: listedAt > at - FRESH_MS,
    canListen,
    folders,
    install: command === "install" ? INSTALL_BEGINS : install,
    // It tells as soon as it asks for work.
    hasOldHelper: studio !== null && isOldHelper(version),
  };
};

export const readComputerWorkspace = async (user: User): Promise<Workspace | null> => {
  const [computer, connection, { voices }] = await Promise.all([readComputerView(user), connectComputer(user), readLists(user)]);
  if (!computer || !connection) return null;
  // Only what is really on that computer.
  const models = getModels(connection, "speak").filter(({ id }) => connection.models.includes(id));
  return { connection: toPublic(connection), models, voices: await markSaved(user, PROVIDER, voices), error: null, computer };
};

// Everything that speaks for this user.
export const listSpeakers = async (user: User): Promise<Workspace[]> => {
  const [apis, computer] = await Promise.all([listWorkspaces(user), readComputerWorkspace(user)]);
  return computer ? [...apis, computer] : apis;
};
