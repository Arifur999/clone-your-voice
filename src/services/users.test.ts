import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "@/types/user.types";
import { getConnection, listPublicConnections, saveConnection } from "./connections.services";
import { deleteGeneration, getMediaKey, listGenerations, saveGeneration } from "./generations.services";
import { acceptInvite, addUser, agreeToTerms, checkLogin, createAccount, createSession, findInvitedName, findUserByToken, listUsers, MAX_USERS, removeUser, renewInvite } from "./users.services";

const env = vi.hoisted(() => ({ APP_PASSWORD: "owner-password", SESSION_SECRET: "s".repeat(32), DATA_DIR: "", USERS_MAY_USE_LOCAL_APIS: false }));
vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ getEnv: () => env }));
// Saving a connection tests its key first.
vi.mock("./providers", async () => ({ ...(await import("./providers/http")), PROVIDER_CLIENTS: { fish: { check: async () => {} } } }));

const OWNER: User = { id: "owner", name: "admin", isOwner: true };
const PASSWORD = "a good password";

const join = async (name: string) => (await acceptInvite((await addUser(name))!, PASSWORD))!;

beforeEach(async () => {
  env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "voice-tts-test-"));
});
afterEach(async () => {
  vi.useRealTimers();
  await rm(env.DATA_DIR, { recursive: true, force: true });
});

describe("signing in", () => {
  it("lets the owner in with APP_PASSWORD only", async () => {
    expect(await checkLogin("Admin ", "owner-password")).toEqual(OWNER);
    expect(await checkLogin("admin", PASSWORD)).toBeNull();
  });

  it("lets a user in with the password they chose, whatever the capitals of the name", async () => {
    const user = await join("Rahim");
    expect(user).toMatchObject({ name: "Rahim", isOwner: false });
    expect(await checkLogin(" rahim", PASSWORD)).toEqual(user);
    expect(await checkLogin("Rahim", "wrong password")).toBeNull();
    expect(await checkLogin("Rahim", "owner-password")).toBeNull();
    expect(await checkLogin("Nobody", PASSWORD)).toBeNull();
  });

  it("does not let anyone in before the invite is accepted", async () => {
    await addUser("Rahim");
    expect(await checkLogin("Rahim", "")).toBeNull();
  });

  it("knows whose session a token is, and ends it when the user is deleted", async () => {
    const user = await join("Rahim");
    const token = await createSession(user);
    expect(await findUserByToken(token)).toEqual(user);
    expect(await findUserByToken(await createSession(OWNER))).toEqual(OWNER);
    expect(await findUserByToken(token.replace(user.id, "owner"))).toBeNull();
    expect(await findUserByToken(undefined)).toBeNull();
    await removeUser(user.id);
    expect(await findUserByToken(token)).toBeNull();
  });
});

describe("making an account", () => {
  it("lets the new user in, and never as the owner", async () => {
    const user = await createAccount("Rahim", PASSWORD);
    expect(user).toMatchObject({ name: "Rahim", isOwner: false });
    expect(await checkLogin("rahim", PASSWORD)).toEqual(user);
    expect(await listUsers()).toMatchObject([{ name: "Rahim", status: "active" }]);
  });

  it("cannot take over a name that exists, also an invited one", async () => {
    await addUser("Karim");
    await createAccount("Rahim", PASSWORD);
    for (const name of ["admin", "ADMIN", "karim", "RAHIM"]) expect(await createAccount(name, "another password")).toBe("taken");
    expect(await checkLogin("Rahim", "another password")).toBeNull();
  });

  it("gives a name to only one of two people who want it at once", async () => {
    const results = await Promise.all([createAccount("Rahim", PASSWORD), createAccount("rahim", PASSWORD)]);
    expect(results.filter((result) => result === "taken")).toHaveLength(1);
  });

  it("stops at the most users the app can hold", async () => {
    const users = Array.from({ length: MAX_USERS }, (_, i) => ({ id: randomUUID(), name: `user ${i}`, passwordHash: null, invite: null }));
    await writeFile(path.join(env.DATA_DIR, "users.json"), JSON.stringify(users));
    expect(await createAccount("Rahim", PASSWORD)).toBe("full");
  });
});

describe("the terms", () => {
  it("are agreed to with the account, also with an invited one", async () => {
    expect(await createAccount("Rahim", PASSWORD)).not.toHaveProperty("mustAgree");
    expect(await join("Karim")).not.toHaveProperty("mustAgree");
  });

  it("have to be agreed to once by somebody from before there were any, or when they change", async () => {
    const [rahim, karim] = [await join("Rahim"), await join("Karim")];
    const file = path.join(env.DATA_DIR, "users.json");
    const saved = JSON.parse(await readFile(file, "utf8")) as { name: string; agreed?: unknown }[];
    const { agreed, ...old } = saved[0]!;
    expect(agreed).toMatchObject({ version: 1 });
    await writeFile(file, JSON.stringify([old, { ...saved[1], agreed: { version: 0, at: 1 } }]));

    for (const user of [rahim, karim]) {
      const token = await createSession(user);
      expect(await findUserByToken(token)).toEqual({ ...user, mustAgree: true });
      await agreeToTerms(user);
      expect(await findUserByToken(token)).toEqual(user);
    }
    expect(await checkLogin("Rahim", PASSWORD)).toEqual(rahim);
  });

  it("are not asked of the owner", async () => {
    expect(await findUserByToken(await createSession(OWNER))).not.toHaveProperty("mustAgree");
  });
});

describe("invites", () => {
  it("work once", async () => {
    const token = (await addUser("Rahim"))!;
    expect(await findInvitedName(token)).toBe("Rahim");
    expect(await acceptInvite(token, PASSWORD)).toMatchObject({ name: "Rahim" });
    expect(await findInvitedName(token)).toBeNull();
    expect(await acceptInvite(token, "another password")).toBeNull();
    expect(await checkLogin("Rahim", PASSWORD)).not.toBeNull();
  });

  it("stop working after a week", async () => {
    const token = (await addUser("Rahim"))!;
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 8 * 24 * 60 * 60 * 1000 });
    expect(await findInvitedName(token)).toBeNull();
    expect(await acceptInvite(token, PASSWORD)).toBeNull();
    expect(await listUsers()).toMatchObject([{ status: "expired" }]);
  });

  it("replace a forgotten password and sign the old devices out", async () => {
    const user = await join("Rahim");
    const oldSession = await createSession(user);
    const token = (await renewInvite(user.id))!;
    expect(await checkLogin("Rahim", PASSWORD)).not.toBeNull();
    await acceptInvite(token, "a new password");
    expect(await checkLogin("Rahim", PASSWORD)).toBeNull();
    expect(await checkLogin("Rahim", "a new password")).toEqual(user);
    expect(await findUserByToken(oldSession)).toBeNull();
  });

  it("refuse a name that is taken, also the owner's", async () => {
    await addUser("Rahim");
    expect(await addUser("RAHIM ")).toBeNull();
    expect(await addUser("Admin")).toBeNull();
  });

  it("keep every user when several are added at once", async () => {
    await Promise.all(["a", "b", "c", "d"].map(addUser));
    expect((await listUsers()).map(({ name }) => name)).toEqual(["a", "b", "c", "d"]);
  });

  it("never write the link or the password to disk", async () => {
    const token = (await addUser("Rahim"))!;
    await join("Karim");
    const file = await readFile(path.join(env.DATA_DIR, "users.json"), "utf8");
    expect(file).not.toContain(token);
    expect(file).not.toContain(PASSWORD);
  });
});

describe("what a user saves", () => {
  const connection = { name: "Fish", provider: "fish" as const, baseUrl: "https://api.fish.audio", apiKey: "secret-key", models: [], voices: [], transcribeModel: "", translateModel: "" };
  const details = { kind: "speech" as const, text: "hi", characters: 2, connectionId: "", connectionName: "", modelId: "", voiceId: "", voiceName: "" };

  it("is invisible to every other user", async () => {
    const [rahim, karim] = [await join("Rahim"), await join("Karim")];
    for (const user of [rahim, OWNER]) {
      await saveConnection(user, connection);
      await saveGeneration(user, details, Buffer.from(user.name));
    }
    expect(await listPublicConnections(karim)).toEqual([]);
    expect(await listGenerations(karim)).toEqual([]);

    const [api] = await listPublicConnections(rahim);
    expect(await getConnection(rahim, api!.id)).toMatchObject({ apiKey: "secret-key" });
    await expect(getConnection(karim, api!.id)).rejects.toThrow("no longer");
    await expect(getConnection(OWNER, api!.id)).rejects.toThrow("no longer");

    const [audio] = await listGenerations(rahim);
    const readMedia = async (user: User) => readFile(path.join(env.DATA_DIR, getMediaKey(user, audio!.id, "mp3")!), "utf8");
    expect(await readMedia(rahim)).toBe("Rahim");
    await expect(readMedia(karim)).rejects.toThrow("ENOENT");
    expect(getMediaKey(rahim, "../../connections", "mp3")).toBeNull();
    await deleteGeneration(karim, audio!.id);
    expect(await listGenerations(rahim)).toHaveLength(1);
  });

  it("stays where it was for the owner", async () => {
    await saveConnection(OWNER, connection);
    await saveGeneration(OWNER, details, Buffer.from("x"));
    expect((await readdir(env.DATA_DIR)).sort()).toEqual(["connections.json", "generations"]);
  });

  it("does not hold the key as plain text", async () => {
    const user = await join("Rahim");
    await saveConnection(user, connection);
    expect(await readFile(path.join(env.DATA_DIR, "users", user.id, "connections.json"), "utf8")).not.toContain("secret-key");
    expect(JSON.stringify(await listPublicConnections(user))).not.toContain("secret-key");
  });

  it("may only use local servers when the owner allows it", async () => {
    const user = await join("Rahim");
    for (const someone of [user, OWNER]) await saveConnection(someone, connection);
    const isLocalAllowed = async (someone: User) => (await getConnection(someone, (await listPublicConnections(someone))[0]!.id)).isLocalAllowed;
    expect([await isLocalAllowed(OWNER), await isLocalAllowed(user)]).toEqual([true, false]);
    env.USERS_MAY_USE_LOCAL_APIS = true;
    expect(await isLocalAllowed(user)).toBe(true);
    env.USERS_MAY_USE_LOCAL_APIS = false;
  });

  it("is deleted with the user, and nobody else's is", async () => {
    const [rahim, karim] = [await join("Rahim"), await join("Karim")];
    for (const user of [rahim, karim, OWNER]) await saveGeneration(user, details, Buffer.from("x"));
    await removeUser(rahim.id);
    await removeUser("owner");
    expect(await readdir(path.join(env.DATA_DIR, "users"))).toEqual([karim.id]);
    expect(await listGenerations(OWNER)).toHaveLength(1);
    expect(await listGenerations(karim)).toHaveLength(1);
  });
});
