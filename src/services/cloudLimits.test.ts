import { beforeEach, describe, expect, it, vi } from "vitest";
import { UPLOAD_FIELD } from "@/lib/uploadField";
import type { Connection } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { assertRoom, recordRemoval, recordSave, recordUserRemoved } from "./budget.services";
import { speakPieces } from "./speakPieces.services";
import { forgetTries, takeTry } from "./throttle.services";
import { readForm, startUpload } from "./uploads.services";

const { saved, blobs, synthesize } = vi.hoisted(() => ({
  saved: new Map<string, unknown>(),
  blobs: new Map<string, ArrayBuffer>(),
  synthesize: vi.fn(async () => Buffer.from("x")),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("@/lib/limits", async (load) => ({ ...(await load<object>()), IS_CLOUD: true }));
vi.mock("./providers", async () => ({ ...(await import("./providers/http")), providerMethod: () => synthesize }));
vi.mock("./storage", () => ({
  storage: {
    readJson: async (key: string) => saved.get(key) ?? null,
    changeJson: async (key: string, change: (current: unknown) => unknown) => {
      const next = change(saved.get(key) ?? null);
      if (next !== null) saved.set(key, next);
    },
  },
}));
vi.mock("./storage/blobs", () => ({ createUploadLink: async (key: string) => `https://blob.test/${key}`, readBlob: async (key: string) => blobs.get(key) ?? null }));

const user = (n: number): User => ({ id: `00000000-0000-4000-8000-00000000000${n}`, name: `user ${n}`, isOwner: false });
const OWNER: User = { id: "owner", name: "admin", isOwner: true };
const MB = 1024 * 1024;

beforeEach(() => {
  saved.clear();
  blobs.clear();
  vi.useRealTimers();
});

describe("the free storage", () => {
  it("stops one user at 100 MB, until something is deleted", async () => {
    await recordSave(user(1), { files: 1, bytes: 100 * MB });
    await expect(assertRoom(user(1))).rejects.toThrow("100 MB here is full");
    await expect(assertRoom(user(2))).resolves.toBeUndefined();
    await recordRemoval(user(1), 50 * MB);
    await expect(assertRoom(user(1))).resolves.toBeUndefined();
  });

  it("starts counting files again every month, but not what is still there", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-31T23:00:00Z") });
    await recordSave(user(1), { files: 200, bytes: MB });
    await expect(assertRoom(user(1))).rejects.toThrow("limit of 200 files");
    vi.setSystemTime(new Date("2027-02-01T00:00:00Z"));
    await expect(assertRoom(user(1))).resolves.toBeUndefined();
    await recordSave(user(1), { files: 1, bytes: MB });
    expect(saved.get("usage.json")).toEqual({ month: "2027-02", files: { [user(1).id]: 1 }, bytes: { [user(1).id]: 2 * MB } });
  });

  it("keeps a part for the owner when all users together are full", async () => {
    for (let n = 1; n <= 7; n += 1) await recordSave(user(n), { files: 200, bytes: 90 * MB });
    await expect(assertRoom(user(8))).rejects.toThrow("storage of this app is full");
    await expect(assertRoom(OWNER)).resolves.toBeUndefined();
    await recordSave(OWNER, { files: 1, bytes: 300 * MB });
    await expect(assertRoom(OWNER)).rejects.toThrow("storage of this app is full");
    for (let n = 1; n <= 7; n += 1) await recordUserRemoved(user(n));
    await expect(assertRoom(OWNER)).resolves.toBeUndefined();
    await expect(assertRoom(user(8))).rejects.toThrow("this month");
  });
});

describe("uploads", () => {
  const formWith = (id: string) => {
    const form = new FormData();
    form.set("language", "bn");
    form.set(`${UPLOAD_FIELD}audio`, JSON.stringify({ id, name: "কথা.mp3", type: "audio/mpeg" }));
    return form;
  };

  it("come back as the file they were", async () => {
    const { id, url } = await startUpload(user(1));
    const key = `users/${user(1).id}/uploads/${id}`;
    expect(url).toBe(`https://blob.test/${key}`);
    blobs.set(key, new Uint8Array([1, 2, 3]).buffer);
    const { audio, language } = await readForm(user(1), formWith(id));
    expect(language).toBe("bn");
    expect(audio).toBeInstanceOf(File);
    expect(audio).toMatchObject({ name: "কথা.mp3", type: "audio/mpeg", size: 3 });
  });

  it("cannot be read by another user, or point anywhere else", async () => {
    const { id } = await startUpload(user(1));
    blobs.set(`users/${user(1).id}/uploads/${id}`, new ArrayBuffer(3));
    await expect(readForm(user(2), formWith(id))).rejects.toThrow("no longer there");
    await expect(readForm(user(2), formWith(`../../${user(1).id}/uploads/${id}`))).rejects.toThrow();
  });
});

describe("tries", () => {
  it("allow 5 passwords a minute for one visitor and name, also when sent together", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: 0 });
    const results = await Promise.all(Array.from({ length: 8 }, async () => takeTry("login", "1.1.1.1 rahim")));
    expect(results.filter(Boolean)).toHaveLength(5);
    expect(await takeTry("login", "2.2.2.2 rahim")).toBe(true);
    vi.setSystemTime(60_001);
    expect(await takeTry("login", "1.1.1.1 rahim")).toBe(true);
  });

  it("start again after a right password", async () => {
    for (let i = 0; i < 5; i += 1) await takeTry("login", "a");
    await forgetTries("login", "a");
    expect(await takeTry("login", "a")).toBe(true);
  });

  it("do not fill the storage with made-up names", async () => {
    for (let i = 0; i < 1_050; i += 1) await takeTry("login", `name ${i}`);
    expect(Object.keys(saved.get("tries.json") as object)).toHaveLength(1_000);
  });
});

it("stops a long job in time and keeps what is done", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: 0 });
  synthesize.mockImplementation(async () => {
    vi.setSystemTime(Date.now() + 60_000);
    return Buffer.from("x");
  });
  const voice = { id: "v", name: "v" } as never;
  const { audio, stoppedBy } = await speakPieces({} as Connection, {} as never, Array.from({ length: 6 }, () => ({ voice, text: "a" })));
  expect(audio).toHaveLength(3);
  expect(stoppedBy).toContain("as long as one job may take");
});
