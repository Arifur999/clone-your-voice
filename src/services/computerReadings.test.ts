import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HelperAnswer, HelperTask } from "@/types/computer.types";
import type { User } from "@/types/user.types";
import { queueDub } from "./computerDubs.services";
import { readQueue, removeJob } from "./computerQueue.services";
import { correctLines, correctText, findDraftRecording, listDrafts, listHeardTexts, queueLines, queueText, readDraft } from "./computerReadings.services";
import { queueSpeech } from "./computerSpeech.services";
import { connectComputer, disconnectComputer } from "./computerStudio.services";
import { saveAgain } from "./computerWork.services";
import type { MixClip } from "./ffmpeg.services";
import { listGenerations } from "./generations.services";
import { giveOrders, takeAnswer } from "./helper.services";
import { createLinkCode, findByToken, linkComputer } from "./linkedComputer.services";
import { openUpload } from "./uploads.services";

const { env, mixDub } = vi.hoisted(() => ({ env: { DATA_DIR: "" }, mixDub: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ getEnv: () => env }));
// The sound itself is tested in ffmpeg.test.ts. Here every "|" is a pause after 100 seconds.
vi.mock("./ffmpeg.services", () => ({
  checkTools: async () => {},
  getSeconds: async (audio: Buffer) => 100 * audio.toString().split("|").length,
  getSpeechSeconds: async () => 2,
  toMp3: async (audio: Buffer) => {
    if (audio.toString() === "not audio") throw new Error("ffmpeg stopped");
    return audio;
  },
  changeTempo: async (audio: Buffer) => audio,
  cutRecording: async (audio: Buffer) =>
    audio
      .toString()
      .split("|")
      .map((part, index) => ({ audio: Buffer.from(part), start: index * 100, seconds: 100 })),
  mixDub,
}));

const RAHIM: User = { id: randomUUID(), name: "Rahim", isOwner: false };
const KARIM: User = { id: randomUUID(), name: "Karim", isOwner: false };
const VOICE = { id: "default", name: "Default", isMine: false, isReady: true, gender: null, previewUrl: null, isSaved: false, sampleId: null };

let token: string;
beforeEach(async () => {
  env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "voice-tts-test-"));
  const linked = await linkComputer((await createLinkCode(RAHIM)).code, "PC");
  if (typeof linked === "string") throw new Error(linked);
  token = `Bearer ${linked.token}`;
  mixDub.mockReset().mockResolvedValue({ mp3: Buffer.from("dub"), video: null, videoProblem: null });
});
afterEach(async () => {
  vi.useRealTimers();
  await rm(env.DATA_DIR, { recursive: true, force: true });
});

const ask = async () => {
  const linked = (await findByToken(token))!;
  return giveOrders(linked.user, linked.computer, { studio: "on", facts: null, busy: [], version: null, folders: null, install: null });
};
const json = (body: unknown, status = 200): HelperAnswer => ({ status, type: "application/json", problem: null, body: Buffer.from(JSON.stringify(body)) });
const sound = (text: string): HelperAnswer => ({ status: 200, type: "audio/flac", problem: null, body: Buffer.from(text) });
const BROKEN = json({ detail: "CUDA out of memory" }, 500);
const NO_MODEL = json({ detail: { error: "asr_model_missing" } }, 409);
// Does the next step the way the computer would, and tells what it was asked.
const answerNext = async (answer: HelperAnswer) => {
  const [task] = (await ask()).tasks;
  await takeAnswer(RAHIM, task!.id, answer);
  return task!;
};
const readForm = async ({ body, type }: HelperTask) =>
  new Request("http://computer", { method: "POST", body: Buffer.from(body!, "base64"), headers: { "Content-Type": type! } }).formData();
const readBody = ({ body }: HelperTask) => JSON.parse(Buffer.from(body!, "base64").toString()) as Record<string, unknown>;
const savedFiles = async (pattern: RegExp) => (await readdir(env.DATA_DIR, { recursive: true, withFileTypes: true })).filter((file) => file.isFile() && pattern.test(path.join(file.parentPath, file.name)));
const recording = (parts: string) => new File([parts], "talk.mp4");
const speak = async (texts: string[]) =>
  queueSpeech(RAHIM, {
    kind: "speech",
    connection: (await connectComputer(RAHIM))!,
    options: { modelId: "omnivoice", language: "bn", speed: 1 },
    tempo: 1,
    lines: texts.map((text) => ({ voice: VOICE, text })),
  });
const NOT_JSON: HelperAnswer = { status: 200, type: "text/html", problem: null, body: Buffer.from("<html>busy</html>") };

describe("speech to text", () => {
  const start = async (parts: string) => queueText(RAHIM, { connection: (await connectComputer(RAHIM))!, recording: recording(parts), language: "bn" });

  it("writes a long recording down part by part, and keeps the text until it is deleted", async () => {
    await start("one|two");
    const first = await answerNext(json({ text: " এক।" }));
    const form = await readForm(first);
    expect(first.path).toBe("/v1/audio/transcriptions");
    expect([form.get("language"), form.get("response_format"), await (form.get("file") as File).text()]).toEqual(["bn", null, "one"]);
    expect(await readQueue(RAHIM)).toMatchObject([{ makes: "text", text: "talk.mp4", done: 1, total: 2, isFinished: false }]);
    expect(await listHeardTexts(RAHIM)).toEqual([]);

    expect(await (await readForm(await answerNext(json({ text: "দুই।" })))).get("file")).toBeInstanceOf(File);
    const [heard] = await listHeardTexts(RAHIM);
    expect(heard).toMatchObject({ name: "talk.mp4", text: "এক। দুই।", problem: null });
    expect(await listHeardTexts(KARIM)).toEqual([]);
    // Nothing is left of the recording, and the computer has nothing more to do.
    expect(await savedFiles(/speech-(jobs|parts)|uploads/)).toEqual([]);
    expect((await ask()).tasks).toEqual([]);

    await removeJob(RAHIM, heard!.id);
    expect(await listHeardTexts(RAHIM)).toEqual([]);
    expect(await savedFiles(/computer-results/)).toEqual([]);
  });

  it("keeps what the user corrected in it", async () => {
    await start("one");
    const { id } = (await readQueue(RAHIM))[0]!;
    await expect(correctText(RAHIM, id, "Too early")).rejects.toThrow("deleted");
    await answerNext(json({ text: "Good mourning." }));

    await correctText(RAHIM, id, "Good morning.");
    expect(await listHeardTexts(RAHIM)).toMatchObject([{ id, text: "Good morning.", problem: null }]);
    await expect(correctText(KARIM, id, "Mine")).rejects.toThrow("deleted");
    await removeJob(RAHIM, id);
    await expect(correctText(RAHIM, id, "Again")).rejects.toThrow("deleted");
    expect(await savedFiles(/computer-results/)).toEqual([]);
  });

  it("listens to the same part again with the model that is downloaded", async () => {
    await start("one|two");
    await answerNext(NO_MODEL);
    await answerNext(json({ models: [{ repo_id: "small", role: "ASR", installed: true, engines: ["faster-whisper"] }] }));
    await answerNext(json({}));
    const again = await readForm(await answerNext(json({ text: "one." })));
    expect(await (again.get("file") as File).text()).toBe("one");
    const next = await readForm(await answerNext(json({ text: "two." })));
    expect(await (next.get("file") as File).text()).toBe("two");
    expect(await listHeardTexts(RAHIM)).toMatchObject([{ text: "one. two." }]);
  });

  it("keeps what it heard when it stops, and says why", async () => {
    await start("one|two|three");
    await answerNext(json({ text: "one." }));
    await answerNext(BROKEN);
    const [heard] = await listHeardTexts(RAHIM);
    expect(heard?.text).toBe("one.");
    expect(heard?.problem).toMatchObject({ values: { done: 1, total: 3 } });
    expect(JSON.stringify(heard?.problem)).toContain("CUDA out of memory");
  });

  it.each([
    ["it stops at once", [BROKEN], "CUDA out of memory"],
    ["nobody speaks", [json({ text: " " }), json({ text: "" })], "No speech was found"],
    ["there is no speech-to-text model", [NO_MODEL, json({ models: [] })], "speech-to-text model"],
  ])("shows only the reason when %s", async (_, answers, reason) => {
    await start("one|two");
    for (const answer of answers) await answerNext(answer);
    const [job] = await readQueue(RAHIM);
    expect(JSON.stringify(job?.problem)).toContain(reason);
    expect(await listHeardTexts(RAHIM)).toEqual([]);
    expect(await savedFiles(/speech-(jobs|parts)/)).toEqual([]);
  });

  it("keeps what it heard when an answer cannot be understood", async () => {
    await start("one|two|three");
    await answerNext(json({ text: "one." }));
    await answerNext(NOT_JSON);
    expect(await listHeardTexts(RAHIM)).toMatchObject([{ text: "one.", problem: { values: { done: 1, total: 3 } } }]);
    expect(JSON.stringify(await listHeardTexts(RAHIM))).toContain("could not be written down");
  });

  it("keeps the newest 20 texts, and deletes none for a recording that is refused", async () => {
    for (let count = 1; count <= 20; count += 1) {
      await start(`${count}`);
      await answerNext(json({ text: `Text ${count}.` }));
    }
    const texts = async () => (await listHeardTexts(RAHIM)).map(({ text }) => text);
    for (let count = 1; count <= 5; count += 1) await speak(["Something else."]);
    await expect(start("21")).rejects.toThrow("already has");
    expect(await texts()).toHaveLength(20);

    for (const { id, isFinished } of await readQueue(RAHIM)) if (!isFinished) await removeJob(RAHIM, id);
    // Lines for a dub do not take the place of a text.
    await readRecording();
    expect(await texts()).toHaveLength(20);
    await start("21");
    expect(await texts()).toHaveLength(19);
    expect(await texts()).not.toContain("Text 1.");
    expect(await savedFiles(/computer-results/)).toHaveLength(19);
  });

  it("refuses a recording that is too long", async () => {
    await expect(start("|".repeat(40))).rejects.toThrow("under 60 minutes");
    expect(await readQueue(RAHIM)).toEqual([]);
  });
});

const PART = (text: string, at: number) => json({ text, words: text.split(" ").map((word, index) => ({ word, start: at + index, end: at + index + 1 })), segments: null });
const readRecording = async (from: "en" | "bn" = "en", to: "en" | "bn" = "bn", translatorId?: string | null) => {
  const connection = (await connectComputer(RAHIM))!;
  await queueLines(RAHIM, { connection, recording: recording("one|two"), from, to, translatorId: translatorId === undefined ? connection.id : translatorId });
};
const readFirstDraft = async () => readDraft(RAHIM, (await readQueue(RAHIM))[0]!.id);

describe("reading a recording for a dub", () => {
  it("knows when each sentence is said, and translates it there", async () => {
    await readRecording();
    const listened = await readForm(await answerNext(PART("Good morning. How are you?", 3)));
    expect([listened.get("response_format"), listened.get("timestamp_granularities[]")]).toEqual(["verbose_json", "word"]);
    await answerNext(PART("Fine.", 5));

    const translating = await answerNext(json({ error: "Install it", code: "argos_pack_missing" }, 409));
    expect(translating.path).toBe("/dub/translate");
    expect(readBody(translating)).toMatchObject({ source_lang: "en", target_lang: "bn", segments: [{ text: "Good morning." }, { text: "How are you?" }, { text: "Fine." }] });
    expect(readBody(await answerNext(json({ pairs: [] })))).toEqual({ source_lang: "en", target_langs: ["bn"] });
    await answerNext(json({ translated: [{ id: "0", text: "সুপ্রভাত।" }, { id: "1", text: "কেমন আছেন?" }, { id: "2", text: "ভালো।" }] }));

    expect(await readFirstDraft()).toMatchObject({
      recording: { name: "talk.mp4" },
      from: "en",
      to: "bn",
      translationProblem: null,
      readingProblem: null,
      lines: [
        { speaker: 1, start: 3, end: 5, translation: "সুপ্রভাত।" },
        { speaker: 1, start: 5, end: 8, translation: "কেমন আছেন?" },
        // In the second part, which begins after 100 seconds.
        { speaker: 1, start: 105, end: 106, text: "Fine.", translation: "ভালো।" },
      ],
    });
    // The recording is still needed, and only its owner can use it.
    const [job] = await readQueue(RAHIM);
    expect(await (await openUpload(RAHIM, await findDraftRecording(RAHIM, job!.id))).text()).toBe("one|two");
    await expect(readDraft(KARIM, job!.id)).rejects.toThrow("no longer there");
    await removeJob(RAHIM, job!.id);
    expect(await savedFiles(/uploads|computer-results|speech-(jobs|parts)/)).toEqual([]);
  });

  it("keeps what the user corrected in the lines", async () => {
    await readRecording("en", "bn", null);
    await answerNext(PART("Good mourning.", 3));
    await answerNext(PART("Fine.", 5));
    const { id } = (await readQueue(RAHIM))[0]!;
    const corrected = [
      { speaker: 1, text: "Good morning.", translation: "সুপ্রভাত।", translatedText: "Good mourning." },
      { speaker: 2, text: "Fine.", translation: "", translatedText: null },
    ];
    await correctLines(RAHIM, id, corrected);
    expect((await readDraft(RAHIM, id)).lines).toEqual([
      { ...corrected[0], start: 3, end: 5 },
      { ...corrected[1], start: 105, end: 106 },
    ]);
    await expect(correctLines(KARIM, id, [])).rejects.toThrow("no longer there");
  });

  it("keeps the lines when they cannot be translated", async () => {
    await readRecording();
    await answerNext(PART("One.", 0));
    await answerNext(PART("Two.", 0));
    await answerNext(json({ error: "Offline translation is unavailable", detail: { code: "argos_runtime_unavailable" } }, 400));
    const { lines, translationProblem } = await readFirstDraft();
    expect(lines.map(({ text, translation }) => [text, translation])).toEqual([["One.", ""], ["Two.", ""]]);
    expect(JSON.stringify(translationProblem)).toContain("Offline translation is unavailable");
  });

  it("says that the app on the computer is too old to translate", async () => {
    await readRecording();
    await answerNext(PART("One.", 0));
    await answerNext(PART("Two.", 0));
    await answerNext({ status: 0, type: null, problem: "not-allowed", body: Buffer.from("") });
    expect(JSON.stringify((await readFirstDraft()).translationProblem)).toContain("too old");
  });

  it("does not translate when the language stays the same, or the user wants to write it", async () => {
    await readRecording("bn", "bn");
    await answerNext(PART("এক।", 0));
    await answerNext(PART("দুই।", 0));
    expect((await readFirstDraft()).lines.map(({ translation }) => translation)).toEqual(["এক।", "দুই।"]);
    await removeJob(RAHIM, (await readQueue(RAHIM))[0]!.id);

    await readRecording("en", "bn", null);
    await answerNext(PART("One.", 0));
    await answerNext(PART("Two.", 0));
    expect((await readFirstDraft()).lines.map(({ translation }) => translation)).toEqual(["", ""]);
  });

  it("spreads the sentences when the model does not say when they are said", async () => {
    await readRecording("bn", "bn");
    await answerNext(json({ text: "এক।" }));
    await answerNext(json({ text: "তিন। চার।", words: [], segments: [] }));
    const { lines } = await readFirstDraft();
    expect(lines.map(({ start }) => Math.round(start))).toEqual([0, 100, 150]);
  });

  it("keeps the lines of the part that it heard", async () => {
    await readRecording();
    await answerNext(PART("One.", 0));
    await answerNext(BROKEN);
    const { lines, readingProblem } = await readFirstDraft();
    expect(lines).toHaveLength(1);
    expect(readingProblem).toMatchObject({ values: { done: 1, total: 2 } });
  });
});

describe("a job that ends in another way", () => {
  it("tells the real reason when nobody spoke until then", async () => {
    await readRecording();
    await answerNext(json({ text: "", words: [], segments: [] }));
    await answerNext(BROKEN);
    expect(JSON.stringify((await readQueue(RAHIM))[0]?.problem)).toContain("CUDA out of memory");
    expect(await listDrafts(RAHIM)).toEqual([]);
  });

  it("keeps the lines when the answer to a translation cannot be understood", async () => {
    await readRecording();
    await answerNext(PART("One.", 0));
    await answerNext(PART("Two.", 0));
    await answerNext(json({ segments: [] }));
    const { lines, translationProblem } = await readFirstDraft();
    expect(lines).toHaveLength(2);
    expect(translationProblem).not.toBeNull();
  });

  it("keeps the finished parts of a text when an answer is no sound", async () => {
    await speak(["One.", "Two.", "Three."]);
    await answerNext(sound("1"));
    await answerNext(sound("not audio"));
    expect(await listGenerations(RAHIM)).toHaveLength(1);
    expect((await readQueue(RAHIM))[0]?.problem).toMatchObject({ values: { done: 1, total: 3 } });
  });

  it("leaves nothing behind when it is cancelled while it is saved", async () => {
    await readRecording("bn", "bn");
    await answerNext(PART("এক।", 0));
    const [job] = await readQueue(RAHIM);
    const [task] = (await ask()).tasks;
    // Cancelled as soon as the app began to save the lines.
    const saving = takeAnswer(RAHIM, task!.id, PART("দুই।", 0));
    await vi.waitFor(async () => expect((await readQueue(RAHIM))[0]?.savingAt).not.toBeNull());
    await removeJob(RAHIM, job!.id);
    await saving;
    expect(await savedFiles(/uploads|computer-results|speech-(jobs|parts)/)).toEqual([]);
  });

  it("is cancelled when the computer is disconnected, and what is finished stays", async () => {
    await readRecording("bn", "bn");
    await answerNext(PART("এক।", 0));
    await answerNext(PART("দুই।", 0));
    await queueText(RAHIM, { connection: (await connectComputer(RAHIM))!, recording: recording("three"), language: "bn" });
    await disconnectComputer(RAHIM);
    expect(await connectComputer(RAHIM)).toBeNull();
    expect(await readQueue(RAHIM)).toMatchObject([{ makes: "lines", isFinished: true }]);
    expect(await savedFiles(/speech-(jobs|parts)/)).toEqual([]);
    const [draft] = await listDrafts(RAHIM);
    expect(draft).toMatchObject({ name: "talk.mp4" });
    expect(await listDrafts(KARIM)).toEqual([]);
    expect((await readDraft(RAHIM, draft!.id)).lines).toHaveLength(2);
  });
});

describe("dubbing", () => {
  const LONG = `${"a".repeat(300)}. ${"b".repeat(300)}.`;
  const start = async (translations: string[]) =>
    queueDub(RAHIM, {
      recording: recording("source"),
      connection: (await connectComputer(RAHIM))!,
      options: { modelId: "omnivoice", language: "bn", speed: 1 },
      tempo: 1,
      keepsOriginal: true,
      lines: translations.map((translation, index) => ({ start: index * 10, translation, voice: VOICE })),
    });
  const clips = () => (mixDub.mock.calls[0]![0] as { clips: MixClip[] }).clips.map(({ start: at, audio }) => [at, audio.toString()]);

  it("speaks every line and puts it into the recording", async () => {
    await start(["One", LONG, "Three"]);
    for (const text of ["1", "2a", "2b"]) await answerNext(sound(text));
    expect(await readQueue(RAHIM)).toMatchObject([{ makes: "dub", done: 3, total: 4 }]);
    const last = await answerNext(sound("3"));
    expect(readBody(last)).toMatchObject({ input: "Three", voice: "default", language: "bn" });

    expect(clips()).toEqual([[0, "1"], [10, "2a2b"], [20, "3"]]);
    expect(mixDub.mock.calls[0]![0]).toMatchObject({ keepsOriginal: true, source: Buffer.from("source") });
    expect(await listGenerations(RAHIM)).toMatchObject([{ kind: "dub", connectionName: "PC", modelId: "omnivoice", voiceName: "Default" }]);
    expect(await readQueue(RAHIM)).toEqual([]);
    expect(await savedFiles(/uploads|speech-(jobs|parts)/)).toEqual([]);
  });

  it("saves the lines that are spoken to their end when it stops", async () => {
    await start(["One", LONG]);
    await answerNext(sound("1"));
    await answerNext(sound("2a"));
    await answerNext(BROKEN);
    expect(clips()).toEqual([[0, "1"]]);
    expect((await readQueue(RAHIM))[0]?.problem).toMatchObject({ values: { done: 1, total: 2 } });
    expect(await listGenerations(RAHIM)).toHaveLength(1);
  });

  it("is put together only once, while the computer goes on asking", async () => {
    let finish: (made: unknown) => void = () => {};
    mixDub.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await start(["One"]);
    const [task] = (await ask()).tasks;
    const saving = takeAnswer(RAHIM, task!.id, sound("1"));
    await vi.waitFor(() => expect(mixDub).toHaveBeenCalled());
    expect((await ask()).tasks).toEqual([]);
    // Sent again, because the first answer took so long.
    await takeAnswer(RAHIM, task!.id, sound("1"));
    expect((await readQueue(RAHIM))[0]).toMatchObject({ problem: null, isFinished: false });
    finish({ mp3: Buffer.from("dub"), video: null, videoProblem: null });
    await saving;
    expect(mixDub).toHaveBeenCalledTimes(1);
    expect(await listGenerations(RAHIM)).toHaveLength(1);
    expect(await readQueue(RAHIM)).toEqual([]);
  });

  it("is put together once more when that went wrong, also when only a part was made", async () => {
    mixDub.mockRejectedValueOnce(new Error("The storage is away"));
    await start(["One", "Two"]);
    await answerNext(sound("1"));
    await answerNext(BROKEN);
    expect(await readQueue(RAHIM)).toMatchObject([{ problem: null, isFinished: false }]);
    // The computer has nothing to do with it any more.
    expect((await ask()).tasks).toEqual([]);

    const jobs = await readQueue(RAHIM);
    await Promise.all([saveAgain(RAHIM, jobs), saveAgain(RAHIM, jobs)]);
    expect(mixDub).toHaveBeenCalledTimes(2);
    expect(await listGenerations(RAHIM)).toHaveLength(1);
    expect(JSON.stringify((await readQueue(RAHIM))[0]?.problem)).toContain("CUDA out of memory");
  });

  it("gives up when it goes wrong a second time", async () => {
    mixDub.mockRejectedValue(new Error("The storage is away"));
    await start(["One"]);
    await answerNext(sound("1"));
    await saveAgain(RAHIM, await readQueue(RAHIM));
    expect((await readQueue(RAHIM))[0]?.problem).toBe("The audio could not be generated or saved.");
    await saveAgain(RAHIM, await readQueue(RAHIM));
    expect(mixDub).toHaveBeenCalledTimes(2);
    expect(await savedFiles(/speech-(jobs|parts)/)).toEqual([]);
  });

  it("is put together once more when the app was stopped in the middle of it", async () => {
    mixDub.mockReturnValueOnce(new Promise(() => {}));
    await start(["One"]);
    const [task] = (await ask()).tasks;
    void takeAnswer(RAHIM, task!.id, sound("1"));
    await vi.waitFor(() => expect(mixDub).toHaveBeenCalled());
    await saveAgain(RAHIM, await readQueue(RAHIM));
    expect(mixDub).toHaveBeenCalledTimes(1);

    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 61 * 60_000 });
    await saveAgain(RAHIM, await readQueue(RAHIM));
    expect(await listGenerations(RAHIM)).toHaveLength(1);
    expect(await readQueue(RAHIM)).toEqual([]);
  });

  it("tells when only the sound could be made", async () => {
    mixDub.mockResolvedValue({ mp3: Buffer.from("dub"), video: null, videoProblem: "The file could not be saved." });
    await start(["One"]);
    await answerNext(sound("1"));
    expect((await readQueue(RAHIM))[0]?.problem).toBe("The file could not be saved.");
    expect(await listGenerations(RAHIM)).toHaveLength(1);
  });

  it("uses the recording that was read before, and keeps it as long as somebody needs it", async () => {
    await readRecording("bn", "bn");
    await answerNext(PART("এক।", 0));
    await answerNext(PART("দুই।", 0));
    const [draft] = await readQueue(RAHIM);
    const connection = (await connectComputer(RAHIM))!;
    await queueDub(RAHIM, {
      recording: await openUpload(RAHIM, await findDraftRecording(RAHIM, draft!.id)),
      connection,
      options: { modelId: "omnivoice", language: "bn", speed: 1 },
      tempo: 1,
      keepsOriginal: false,
      lines: [{ start: 0, translation: "এক।", voice: VOICE }],
    });
    expect(await savedFiles(/uploads/)).toHaveLength(1);
    await removeJob(RAHIM, draft!.id);
    expect(await savedFiles(/uploads/)).toHaveLength(1);
    await answerNext(sound("1"));
    expect(mixDub).toHaveBeenCalled();
    expect(await savedFiles(/uploads/)).toEqual([]);
  });
});
