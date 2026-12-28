import { randomUUID } from "node:crypto";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import type { HelperAnswer } from "@/types/computer.types";
import type { User } from "@/types/user.types";
import { queueDub } from "./computerDubs.services";
import { readQueue } from "./computerQueue.services";
import { findDraftRecording, listDrafts, queueLines } from "./computerReadings.services";
import { connectComputer } from "./computerStudio.services";
import { listGenerations } from "./generations.services";
import { giveOrders, takeAnswer } from "./helper.services";
import { createLinkCode, findByToken, linkComputer } from "./linkedComputer.services";
import { openUpload } from "./uploads.services";

// On Vercel an upload is gone after a day, and a computer may be off for longer than that.

const { saved, files, mixDub } = vi.hoisted(() => ({ saved: new Map<string, unknown>(), files: new Map<string, Buffer>(), mixDub: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: vi.fn() }));
vi.mock("@vercel/functions", () => ({ dangerouslyDeleteByTag: async () => {} }));
vi.mock("@/lib/limits", async (load) => ({ ...(await load<object>()), IS_CLOUD: true }));
vi.mock("./storage/blobs", () => ({ createUploadLink: async (key: string) => key }));
vi.mock("./storage", () => ({
  storage: {
    readJson: async (key: string) => saved.get(key) ?? null,
    changeJson: async (key: string, change: (current: unknown) => unknown) => {
      const next = change(saved.get(key) ?? null);
      if (next !== null) saved.set(key, next);
    },
    listJson: async (folder: string) => [...saved].filter(([key]) => key.startsWith(`${folder}/`)).map(([, value]) => value),
    saveFile: async (key: string, data: Buffer) => void files.set(key, data),
    readFile: async (key: string) => files.get(key) ?? null,
    remove: async (...keys: string[]) => keys.forEach((key) => saved.delete(key)),
  },
}));
vi.mock("./ffmpeg.services", () => ({
  checkTools: async () => {},
  getSeconds: async () => 100,
  getSpeechSeconds: async () => 2,
  toMp3: async (audio: Buffer) => audio,
  cutRecording: async (audio: Buffer) => [{ audio, start: 0, seconds: 100 }],
  mixDub,
}));

const RAHIM: User = { id: randomUUID(), name: "Rahim", isOwner: false };
const VOICE = { id: "default", name: "Default", isMine: false, isReady: true, gender: null, previewUrl: null, isSaved: false, sampleId: null };
const HOUR = 60 * 60_000;
const TOO_OLD = "A recording is only kept for one day, and that time is over. Choose it again.";

let token: string;
beforeEach(async () => {
  saved.clear();
  files.clear();
  vi.stubGlobal("fetch", async (key: string, { body }: { body: File }) => {
    files.set(key, Buffer.from(await body.arrayBuffer()));
    return new Response(null);
  });
  const linked = await linkComputer((await createLinkCode(RAHIM)).code, "PC");
  if (typeof linked === "string") throw new Error(linked);
  token = `Bearer ${linked.token}`;
  mixDub.mockReset().mockResolvedValue({ mp3: Buffer.from("dub"), video: null, videoProblem: null });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ask = async () => {
  const linked = (await findByToken(token))!;
  return giveOrders(linked.user, linked.computer, { studio: "on", facts: null, busy: [], version: null, folders: null, install: null });
};
const heard: HelperAnswer = { status: 200, type: "application/json", problem: null, body: Buffer.from(JSON.stringify({ text: "One." })) };
const sound: HelperAnswer = { status: 200, type: "audio/flac", problem: null, body: Buffer.from("sound") };
const answerNext = async (answer: HelperAnswer) => takeAnswer(RAHIM, (await ask()).tasks[0]!.id, answer);
const later = (hours: number) => vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + hours * HOUR });
const problems = async () => (await readQueue(RAHIM)).map(({ problem }) => problem);

const read = async (to: "bn" | "en" = "bn") => queueLines(RAHIM, { connection: (await connectComputer(RAHIM))!, recording: new File(["talk"], "talk.mp4"), from: "bn", to, translatorId: null });
const dub = async (recording = new File(["talk"], "talk.mp4")) =>
  queueDub(RAHIM, {
    recording,
    connection: (await connectComputer(RAHIM))!,
    options: { modelId: "omnivoice", language: "bn", speed: 1 },
    tempo: 1,
    keepsOriginal: false,
    lines: ["One", "Two"].map((translation, index) => ({ start: index * 10, translation, voice: VOICE })),
  });

it("gives a computer nothing to do for a recording that is gone", async () => {
  await read();
  await dub();
  later(24);
  expect((await ask()).tasks).toEqual([]);
  expect((await ask()).tasks).toEqual([]);
  expect(await problems()).toEqual([TOO_OLD, TOO_OLD]);
  expect([...saved.keys()].filter((key) => /speech-(jobs|parts)|computer-results/.test(key))).toEqual([]);
});

it("saves the lines that were spoken before, without the recording", async () => {
  await dub();
  await answerNext(sound);
  files.clear();
  later(24);
  expect((await ask()).tasks).toEqual([]);
  expect(mixDub.mock.calls[0]![0]).toMatchObject({ source: null, clips: [{ start: 0 }] });
  expect(await listGenerations(RAHIM)).toHaveLength(1);
  expect(await problems()).toMatchObject([{ values: { done: 1, total: 2, reason: { text: TOO_OLD } } }]);
});

it("saves all lines when the recording went away while they were spoken", async () => {
  await dub();
  await answerNext(sound);
  files.clear();
  await answerNext(sound);
  expect(await listGenerations(RAHIM)).toHaveLength(1);
  expect(await problems()).toMatchObject([{ key: "Only the sound could be made. {reason}" }]);
});

it("tells the lines of the same recording apart", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-10T08:00:00Z") });
  await read();
  await answerNext(heard);
  later(1);
  await read("en");
  await answerNext(heard);
  expect(await listDrafts(RAHIM)).toMatchObject([
    { name: "talk.mp4", sentAt: "2027-01-10T09:00:00.000Z", languages: { from: "bn", to: "en" } },
    { name: "talk.mp4", sentAt: "2027-01-10T08:00:00.000Z", languages: { from: "bn", to: "bn" } },
  ]);
});

it("shows lines only as long as their recording is there, and counts from when that was sent", async () => {
  await read();
  await answerNext(heard);
  const [draft] = await listDrafts(RAHIM);
  later(20);
  expect(await listDrafts(RAHIM)).toHaveLength(1);
  await dub(await openUpload(RAHIM, await findDraftRecording(RAHIM, draft!.id)));
  later(4);
  expect(await listDrafts(RAHIM)).toEqual([]);
  expect((await ask()).tasks).toEqual([]);
  expect((await problems()).at(-1)).toBe(TOO_OLD);
});
