import "server-only";
import { randomUUID } from "node:crypto";
import { getEnv } from "@/env";
import { canDo, getModels, PROVIDER_IDS, type ModelTask, type ProviderId, type Task } from "@/lib/providers/catalog";
import { decryptSecret, encryptSecret } from "@/lib/secretBox";
import { z } from "@/lib/zod";
import type { Connection, PublicConnection, Workspace } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { PROVIDER_CLIENTS, ProviderError, providerMethod } from "./providers";
import { markSaved } from "./savedVoices.services";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// Each user's connections live in connections.json in their folder, with the keys encrypted.

const storedSchema = z.array(
  z.object({
    id: z.uuid(),
    name: z.string(),
    provider: z.enum(PROVIDER_IDS),
    baseUrl: z.string(),
    encryptedKey: z.string(),
    models: z.array(z.string()),
    voices: z.array(z.string()),
    transcribeModel: z.string(),
    // Missing in files from before dubbing existed.
    translateModel: z.string().default(""),
  }),
);

const connectionsKey = (user: User) => userKey(user, "connections.json");

export const mayUseLocalApis = (user: User) => user.isOwner || getEnv().USERS_MAY_USE_LOCAL_APIS;

const listConnections = async (user: User): Promise<Connection[]> => {
  const stored = (await storage.readJson(connectionsKey(user))) ?? [];
  return storedSchema.parse(stored).map(({ encryptedKey, ...connection }) => ({
    ...connection,
    // Unreadable after SESSION_SECRET changes. The key then has to be entered again.
    apiKey: decryptSecret(encryptedKey, getEnv().SESSION_SECRET) ?? "",
    isLocalAllowed: mayUseLocalApis(user),
  }));
};

const writeConnections = async (user: User, connections: Connection[]) => {
  const stored = connections.map(({ apiKey, isLocalAllowed, ...connection }) => ({
    ...connection,
    encryptedKey: encryptSecret(apiKey, getEnv().SESSION_SECRET),
  }));
  await storage.changeJson(connectionsKey(user), () => stored);
};

export const getConnection = async (user: User, id: string): Promise<Connection> => {
  const connection = (await listConnections(user)).find((item) => item.id === id);
  if (!connection) throw new ProviderError("That API is no longer in API settings. Reload the page.");
  return connection;
};

export const findConnection = async (user: User, provider: ProviderId): Promise<Connection | undefined> =>
  (await listConnections(user)).find((item) => item.provider === provider);

// Without an id this adds a connection. An empty key on an existing one means "keep the old key".
export const saveConnection = async (user: User, { id, ...input }: Omit<Connection, "id" | "isLocalAllowed"> & { id?: string }) => {
  const connections = await listConnections(user);
  const existing = connections.find((item) => item.id === id);
  const connection: Connection = {
    ...input,
    id: existing?.id ?? randomUUID(),
    apiKey: input.apiKey || existing?.apiKey || "",
    isLocalAllowed: mayUseLocalApis(user),
  };

  await PROVIDER_CLIENTS[connection.provider].check(connection);
  await writeConnections(
    user,
    existing ? connections.map((item) => (item.id === existing.id ? connection : item)) : [...connections, connection],
  );
};

export const deleteConnection = async (user: User, id: string) => {
  await writeConnections(user, (await listConnections(user)).filter((item) => item.id !== id));
};

export const listVoices = async (user: User, connection: Connection) =>
  markSaved(user, connection.provider, await providerMethod(connection, "listVoices")(connection));

export const toPublic = ({ apiKey, isLocalAllowed, relay, ...connection }: Connection): PublicConnection => ({ ...connection, hasKey: apiKey !== "" });

export const listPublicConnections = async (user: User) => (await listConnections(user)).map(toPublic);

export const listConnectionsFor = async (user: User, task: Task) =>
  (await listPublicConnections(user)).filter((connection) => canDo(connection, task));

// The same as a choice of API and model, for the tasks where the user picks the model.
export const listApiOptions = async (user: User, task: ModelTask) =>
  (await listConnectionsFor(user, task)).map((connection) => ({ id: connection.id, name: connection.name, models: getModels(connection, task) }));

// The connections that can speak, with their voices. One API being down must not hide the
// others, so its error travels with its workspace.
export const listWorkspaces = async (user: User): Promise<Workspace[]> =>
  Promise.all(
    (await listConnections(user))
      .filter((connection) => canDo(connection, "speak"))
      .map(async (connection) => {
        const base = { connection: toPublic(connection), models: getModels(connection, "speak") };
        try {
          return { ...base, voices: await listVoices(user, connection), error: null };
        } catch (error) {
          if (!(error instanceof ProviderError)) throw error;
          return { ...base, voices: [], error: error.text };
        }
      }),
  );
