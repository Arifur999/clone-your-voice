import { randomUUID } from "node:crypto";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HELPER } from "@/lib/computer/helperVersion";
import { planVersion } from "@/lib/tts/version";
import type { HelperAnswer, HelperTask, StudioPower } from "@/types/computer.types";
import type { User } from "@/types/user.types";
import { askComputer } from "./computerCalls.services";
import { readQueue, removeJob } from "./computerQueue.services";
import { forgetNewVoice, queueClone, queueSpeech, queueVersion } from "./computerSpeech.services";
import { saveLists } from "./computerLists.services";
import { connectComputer, readComputerView, readComputerWorkspace } from "./computerStudio.services";
import { deleteGeneration, listGenerations, readEditable } from "./generations.services";
import { giveOrders, takeAnswer } from "./helper.services";
import { createLinkCode, findByToken, linkComputer, readWake, unlinkComputer, wakeComputer, type ComputerReport } from "./linkedComputer.services";
import { listShared, readSharedPart } from "./sharedFiles.services";

const env = vi.hoisted(() => ({ DATA_DIR: "" }));
vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ getEnv: () => env }));
// The sound itself is tested in ffmpeg.test.ts.
vi.mock("./ffmpeg.services", () => ({ checkTools: async () => {}, toShortWav: async (audio: Buffer) => audio, toMp3: async (audio: Buffer) => audio, changeTempo: async (audio: Buffer) => audio }));

const RAHIM: User = { id: randomUUID(), name: "Rahim", isOwner: false };
const KARIM: User = { id: randomUUID(), name: "Karim", isOwner: false };
const MINUTE = 60_000;

const link = async (user: User) => {
  const linked = await linkComputer((await createLinkCode(user)).code, `PC of ${user.name}`);
  if (typeof linked === "string") throw new Error(linked);
  return `Bearer ${linked.token}`;
};
// What the helper on that computer does when it asks for work.
const ask = async (token: string, studio: StudioPower = "on", busy: string[] = [], told: Partial<ComputerReport> = {}) => {
  const linked = await findByToken(token);
  if (!linked) throw new Error("Not linked");
  return giveOrders(linked.user, linked.computer, { studio, facts: null, busy, version: null, folders: null, install: null, ...told });
};
const sound = (text: string): HelperAnswer => ({ status: 200, type: "audio/flac", problem: null, body: Buffer.from(text) });
const speak = async (user: User, text: string) =>
  queueSpeech(user, {
    kind: "speech",
    connection: (await connectComputer(user))!,
    options: { modelId: "omnivoice", language: "bn", speed: 1 },
    tempo: 1,
    lines: [{ voice: { id: "default", name: "Default" }, text }],
  });
// Two pieces, because one may have 400 characters.
const LONG_TEXT = `${"a".repeat(300)}. ${"b".repeat(300)}.`;

beforeEach(async () => {
  env.DATA_DIR = await mkdtemp(path.join(tmpdir(), "voice-tts-test-"));
});
afterEach(async () => {
  vi.useRealTimers();
  await rm(env.DATA_DIR, { recursive: true, force: true });
});

describe("linking a computer", () => {
  it("takes the code once, in any spelling, and not when it is old", async () => {
    const { code } = await createLinkCode(RAHIM);
    expect(await linkComputer("AAAA-AAAA", "PC")).toBe("wrong-code");
    expect(await linkComputer(code.toLowerCase().replace("-", " "), "PC")).toHaveProperty("token");
    expect(await linkComputer(code, "PC")).toBe("wrong-code");

    vi.useFakeTimers();
    const { code: old } = await createLinkCode(RAHIM);
    vi.advanceTimersByTime(11 * MINUTE);
    expect(await linkComputer(old, "PC")).toBe("wrong-code");
  });

  it("only knows the token of the computer that is linked now", async () => {
    const first = await link(RAHIM);
    expect((await findByToken(first))?.user.id).toBe(RAHIM.id);
    expect(await findByToken(first.replace(RAHIM.id, KARIM.id))).toBeNull();
    expect(await findByToken(`${first}x`)).toBeNull();
    expect(await findByToken(null)).toBeNull();

    const second = await link(RAHIM);
    expect(await findByToken(first)).toBeNull();
    await unlinkComputer(RAHIM);
    expect(await findByToken(second)).toBeNull();
    expect(await readComputerView(RAHIM)).toBeNull();
  });

  it("writes neither the code nor the token down", async () => {
    const { code } = await createLinkCode(KARIM);
    const token = await link(RAHIM);
    const files = (await readdir(env.DATA_DIR, { recursive: true })).filter((file) => file.endsWith(".json"));
    const texts = await Promise.all(files.map(async (file) => readFile(path.join(env.DATA_DIR, file), "utf8")));
    expect(texts.join()).not.toContain(code.replace("-", ""));
    expect(texts.join()).not.toContain(token.split(".").at(-1));
  });

  it("keeps the computers of two users apart", async () => {
    const [rahims, karims] = [await link(RAHIM), await link(KARIM)];
    await speak(RAHIM, "Only for Rahim");
    expect((await ask(karims)).tasks).toEqual([]);
    const [task] = (await ask(rahims)).tasks;
    await takeAnswer(KARIM, task!.id, sound("wrong"));
    expect(await listGenerations(KARIM)).toEqual([]);
    expect(await readQueue(RAHIM)).toHaveLength(1);
  });
});

describe("sleeping", () => {
  it("sleeps when nobody uses it, and wakes when somebody comes back", async () => {
    vi.useFakeTimers();
    const token = await link(RAHIM);
    const { computer } = (await findByToken(token))!;
    expect((await ask(token)).isIdle).toBe(false);
    expect((await readComputerView(RAHIM))?.isOnline).toBe(true);

    vi.advanceTimersByTime(2 * MINUTE);
    const { isIdle, wake } = await ask(token);
    expect(isIdle).toBe(true);
    expect((await readComputerView(RAHIM))?.isOnline).toBe(false);

    expect(await readWake(RAHIM.id, computer.id)).toBe(wake);
    await wakeComputer(RAHIM);
    expect(await readWake(RAHIM.id, computer.id)).toBeGreaterThan(wake);
    expect((await ask(token)).isIdle).toBe(false);
  });

  it("tells how far the installation of VoiceStudio is, from the click on", async () => {
    const token = await link(RAHIM);
    await ask(token, "missing");
    expect(await readComputerView(RAHIM)).toMatchObject({ studio: "missing", install: null });

    await wakeComputer(RAHIM, "install");
    expect(await readComputerView(RAHIM)).toMatchObject({ install: { percent: 0, hasFailed: false } });
    // It has not begun yet when it hears of it.
    expect((await ask(token, "missing")).command).toBe("install");
    expect(await readComputerView(RAHIM)).toMatchObject({ install: { percent: 0, hasFailed: false } });

    await ask(token, "missing", [], { install: { percent: 45, hasFailed: false } });
    expect(await readComputerView(RAHIM)).toMatchObject({ install: { percent: 45, hasFailed: false } });
    await ask(token, "missing", [], { install: { percent: null, hasFailed: true } });
    expect(await readComputerView(RAHIM)).toMatchObject({ install: { percent: null, hasFailed: true } });
    // The second try does not begin with the failure of the first.
    await wakeComputer(RAHIM, "install");
    expect(await readComputerView(RAHIM)).toMatchObject({ install: { percent: 0, hasFailed: false } });

    await ask(token, "setup");
    expect(await readComputerView(RAHIM)).toMatchObject({ studio: "setup", install: null });
  });

  it("stops a text with the reason while VoiceStudio waits for its first click", async () => {
    const token = await link(RAHIM);
    await ask(token, "setup");
    await speak(RAHIM, "Hello");
    // This opens its window on the computer.
    expect((await ask(token, "setup")).command).toBe("start");
    await ask(token, "setup");
    expect((await readQueue(RAHIM))[0]?.problem).toBe("VoiceStudio waits for one click on your computer. The page On your computer says which.");
  });

  it("gives a command once", async () => {
    const token = await link(RAHIM);
    await wakeComputer(RAHIM, "stop");
    expect((await ask(token)).command).toBe("stop");
    expect((await ask(token)).command).toBeNull();
  });

  it("tells a stranger nothing", async () => {
    expect(await readWake(RAHIM.id, randomUUID())).toBeNull();
    expect(await readWake("../owner", randomUUID())).toBeNull();
  });
});

describe("speaking on the computer", () => {
  it("makes a long text piece by piece and saves it as one audio", async () => {
    const token = await link(RAHIM);
    await speak(RAHIM, LONG_TEXT);
    expect((await ask(token, "off")).command).toBe("start");

    const [first] = (await ask(token)).tasks;
    const request = JSON.parse(Buffer.from(first!.body!, "base64").toString()) as Record<string, string>;
    expect(first).toMatchObject({ method: "POST", path: "/v1/audio/speech" });
    expect(request).toMatchObject({ model: "omnivoice", language: "bn", response_format: "flac" });
    expect(LONG_TEXT.startsWith(request.input!)).toBe(true);
    // It is still working on it.
    expect((await ask(token, "on", [first!.id])).tasks).toEqual([]);

    await takeAnswer(RAHIM, first!.id, sound("one "));
    // The same answer again changes nothing.
    await takeAnswer(RAHIM, first!.id, sound("again "));
    expect(await readQueue(RAHIM)).toMatchObject([{ done: 1, total: 2, problem: null }]);

    const [second] = (await ask(token)).tasks;
    expect(second!.id).not.toBe(first!.id);
    await takeAnswer(RAHIM, second!.id, sound("two"));
    expect(await readQueue(RAHIM)).toEqual([]);
    expect(await listGenerations(RAHIM)).toMatchObject([{ kind: "speech", text: LONG_TEXT, modelId: "omnivoice", connectionName: "PC of Rahim" }]);
    const files = await readdir(env.DATA_DIR, { recursive: true });
    const audio = files.find((file) => file.endsWith(".mp3"))!;
    expect(await readFile(path.join(env.DATA_DIR, audio), "utf8")).toBe("one two");
    // Nothing is left of the work itself.
    expect(files.filter((file) => /speech-(jobs|parts).*\.json$/.test(file))).toEqual([]);
  });

  it("tells every open page that there is something new, also after a short job", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() });
    const token = await link(RAHIM);
    const before = (await readComputerView(RAHIM))!;
    await speak(RAHIM, "One");
    expect((await readComputerView(RAHIM))?.madeAt).toBe(before.madeAt);
    await takeAnswer(RAHIM, (await ask(token)).tasks[0]!.id, sound("one"));
    const after = (await readComputerView(RAHIM))!;
    // The job itself came and went between the two looks.
    expect([before.jobs, after.jobs]).toEqual([[], []]);
    expect(after.madeAt).toBeGreaterThan(before.madeAt);
  });

  it("saves the finished part when a later one fails, and says why", async () => {
    const token = await link(RAHIM);
    await speak(RAHIM, LONG_TEXT);
    await takeAnswer(RAHIM, (await ask(token)).tasks[0]!.id, sound("one"));
    const failed = { status: 500, type: "application/json", problem: null, body: Buffer.from('{"detail":"CUDA out of memory"}') };
    await takeAnswer(RAHIM, (await ask(token)).tasks[0]!.id, failed);

    const [job] = await readQueue(RAHIM);
    expect(JSON.stringify(job!.problem)).toContain("CUDA out of memory");
    expect((await listGenerations(RAHIM))[0]?.text.startsWith("a")).toBe(true);
    // It does not try again by itself.
    expect((await ask(token)).tasks).toEqual([]);
    await removeJob(RAHIM, job!.id);
    expect(await readQueue(RAHIM)).toEqual([]);
  });

  it("stops when VoiceStudio is not there, after trying to start it", async () => {
    const token = await link(RAHIM);
    await speak(RAHIM, "Hello");
    expect((await ask(token, "broken")).command).toBe("start");
    expect((await readQueue(RAHIM))[0]?.problem).toBeNull();
    await ask(token, "missing");
    expect((await readQueue(RAHIM))[0]?.problem).not.toBeNull();
    expect(await listGenerations(RAHIM)).toEqual([]);
  });

  it("forgets a text that was cancelled, and takes only a few at a time", async () => {
    const token = await link(RAHIM);
    for (let count = 0; count < 5; count += 1) await speak(RAHIM, `Text ${count}`);
    await expect(speak(RAHIM, "One too many")).rejects.toThrow("5 things to do");
    const [task] = (await ask(token)).tasks;
    await removeJob(RAHIM, (await readQueue(RAHIM))[0]!.id);
    await takeAnswer(RAHIM, task!.id, sound("late"));
    expect(await listGenerations(RAHIM)).toEqual([]);
    expect(await readQueue(RAHIM)).toHaveLength(4);
  });
});

describe("changing audio that the computer made", () => {
  const readAudio = async (id: string) => readFile(path.join(env.DATA_DIR, "users", RAHIM.id, "generations", `${id}.mp3`), "utf8");
  const makeFirst = async (token: string) => {
    await speak(RAHIM, LONG_TEXT);
    for (const text of ["one ", "two "]) await takeAnswer(RAHIM, (await ask(token)).tasks[0]!.id, sound(text));
    return (await readEditable(RAHIM, (await listGenerations(RAHIM))[0]!.id))!;
  };
  const change = async (audio: Awaited<ReturnType<typeof makeFirst>>, texts: string[]) => {
    const wanted = texts.map((text, index) => ({ voiceId: "default", text, old: index < 2 ? index : null, isAgain: false }));
    const pieces = planVersion(audio, { connectionId: audio.setup.connectionId, modelId: "omnivoice", language: "bn", speed: 1 }, wanted, [{ id: "default", name: "Default" }], 400);
    await queueVersion(RAHIM, { audio, connection: (await connectComputer(RAHIM))!, options: { modelId: "omnivoice", language: "bn", speed: 1 }, tempo: 1, pieces });
  };

  it("only speaks what changed, and keeps the old audio", async () => {
    const token = await link(RAHIM);
    const first = await makeFirst(token);
    expect(first.parts.map(({ bytes }) => bytes)).toEqual([4, 4]);
    await change(first, [first.parts[0]!.text, "Better", "And more"]);

    const spoken: string[] = [];
    for (const text of ["TWO ", "three"]) {
      const [task] = (await ask(token)).tasks;
      spoken.push((JSON.parse(Buffer.from(task!.body!, "base64").toString()) as { input: string }).input);
      await takeAnswer(RAHIM, task!.id, sound(text));
    }
    expect(spoken).toEqual(["Better", "And more"]);
    const [second, old] = await listGenerations(RAHIM);
    expect([await readAudio(second!.id), await readAudio(old!.id)]).toEqual(["one TWO three", "one two "]);
    expect(second?.speech?.versionOf).toBe(first.id);

    // A version of a version belongs to the first one too.
    const again = (await readEditable(RAHIM, second!.id))!;
    expect(again.firstId).toBe(first.id);
    expect(again.parts.map(({ text, bytes }) => [text, bytes]).slice(1)).toEqual([["Better", 4], ["And more", 5]]);
    expect(await readEditable(KARIM, second!.id)).toBeNull();
  });

  it("remembers what the part says that could not be made, and goes on from there", async () => {
    const token = await link(RAHIM);
    const first = await makeFirst(token);
    await change(first, ["Better", "Better too"]);
    await takeAnswer(RAHIM, (await ask(token)).tasks[0]!.id, sound("ONE "));
    await takeAnswer(RAHIM, (await ask(token)).tasks[0]!.id, { status: 500, type: "application/json", problem: null, body: Buffer.from('{"detail":"broken"}') });
    const [second] = await listGenerations(RAHIM);
    expect([second?.text, await readAudio(second!.id)]).toEqual(["Better", "ONE "]);
    const stopped = (await readEditable(RAHIM, second!.id))!;
    expect(stopped.parts.map(({ text, isMade }) => [text, isMade])).toEqual([["Better", true], ["Better too", false]]);

    await change(stopped, ["Better", "Better too"]);
    await takeAnswer(RAHIM, (await ask(token)).tasks[0]!.id, sound("TWO"));
    const [third] = await listGenerations(RAHIM);
    expect([third?.text, await readAudio(third!.id)]).toEqual(["Better Better too", "ONE TWO"]);
  });

  it("can go on with a text that stopped the first time", async () => {
    const token = await link(RAHIM);
    await speak(RAHIM, LONG_TEXT);
    await takeAnswer(RAHIM, (await ask(token)).tasks[0]!.id, sound("one "));
    await takeAnswer(RAHIM, (await ask(token)).tasks[0]!.id, { status: 500, type: "application/json", problem: null, body: Buffer.from('{"detail":"broken"}') });
    const [only] = await listGenerations(RAHIM);
    const { parts } = (await readEditable(RAHIM, only!.id))!;
    expect(parts.map(({ text, isMade }) => [text[0], isMade])).toEqual([["a", true], ["b", false]]);
    expect(only?.text).toBe(parts[0]!.text);
  });

  it("keeps what is new when the old audio was deleted meanwhile", async () => {
    const token = await link(RAHIM);
    const first = await makeFirst(token);
    await change(first, [first.parts[0]!.text, "Better"]);
    await deleteGeneration(RAHIM, first.id);
    await takeAnswer(RAHIM, (await ask(token)).tasks[0]!.id, sound("TWO"));
    const [second] = await listGenerations(RAHIM);
    expect([second?.text, second?.speech?.versionOf, await readAudio(second!.id)]).toEqual(["Better", null, "TWO"]);
    expect((await readEditable(RAHIM, second!.id))?.parts.map(({ isMade }) => isMade)).toEqual([false, true]);
  });
});

describe("cloning on the computer", () => {
  const json = (body: unknown, status = 200): HelperAnswer => ({ status, type: "application/json", problem: null, body: Buffer.from(JSON.stringify(body)) });
  const NO_MODEL = json({ detail: { error: "asr_model_missing" } }, 409);
  const clone = async (user: User, text: string, sampleId: string | null = null) =>
    queueClone(user, {
      connection: (await connectComputer(user))!,
      options: { modelId: "omnivoice", language: "bn", speed: 1 },
      tempo: 1,
      name: "My voice",
      clip: new File(["the sample"], "clip.wav"),
      sampleId,
      text,
    });
  const readForm = async ({ body, type }: HelperTask) =>
    new Request("http://computer", { method: "POST", body: Buffer.from(body!, "base64"), headers: { "Content-Type": type! } }).formData();
  // Does the next step the way the computer would, and tells what it was asked.
  const answerNext = async (token: string, user: User, answer: HelperAnswer) => {
    const [task] = (await ask(token)).tasks;
    await takeAnswer(user, task!.id, answer);
    return task!;
  };
  const savedFiles = async () => (await readdir(env.DATA_DIR, { recursive: true })).filter((file) => /speech-(jobs|parts).*\.json$/.test(file));

  it("writes down the sample, makes the voice and speaks the text in it", async () => {
    const token = await link(RAHIM);
    await clone(RAHIM, "Hello");
    expect((await ask(token, "off")).command).toBe("start");

    const listened = await answerNext(token, RAHIM, json({ text: " what I said " }));
    expect(listened).toMatchObject({ method: "POST", path: "/v1/audio/transcriptions" });
    expect(await ((await readForm(listened)).get("file") as File).text()).toBe("the sample");

    const saved = await answerNext(token, RAHIM, json({ id: "p1" }));
    const form = await readForm(saved);
    expect(saved).toMatchObject({ method: "POST", path: "/profiles" });
    expect([form.get("name"), form.get("kind"), form.get("ref_text")]).toEqual(["My voice", "clone", "what I said"]);
    expect(await (form.get("ref_audio") as File).text()).toBe("the sample");
    // The voice is there before the text is spoken.
    expect((await readComputerWorkspace(RAHIM))?.voices[0]).toMatchObject({ id: "p1", name: "My voice", isMine: true });

    const spoken = await answerNext(token, RAHIM, sound("hello"));
    expect(JSON.parse(Buffer.from(spoken.body!, "base64").toString())).toMatchObject({ model: "omnivoice", voice: "p1", input: "Hello" });
    expect(await listGenerations(RAHIM)).toMatchObject([{ kind: "speech", text: "Hello", voiceId: "p1", voiceName: "My voice" }]);
    expect(await readQueue(RAHIM)).toMatchObject([{ isFinished: true, problem: null, clone: { name: "My voice", voiceId: "p1" } }]);
    expect(await savedFiles()).toEqual([]);
    expect((await ask(token)).tasks).toEqual([]);

    // The other user sees nothing of it.
    expect(await readQueue(KARIM)).toEqual([]);
    expect(await readComputerWorkspace(KARIM)).toBeNull();
    await forgetNewVoice(RAHIM, "p1");
    expect(await readQueue(RAHIM)).toEqual([]);
  });

  it("only makes the voice when there is no text, and shows the newest one", async () => {
    const token = await link(RAHIM);
    for (const id of ["p1", "p2"]) {
      await clone(RAHIM, "");
      await answerNext(token, RAHIM, json({ text: "words" }));
      await answerNext(token, RAHIM, json({ id }));
    }
    expect(await readQueue(RAHIM)).toMatchObject([{ isFinished: true, clone: { voiceId: "p2" } }]);
    expect(await listGenerations(RAHIM)).toEqual([]);
    expect((await readComputerWorkspace(RAHIM))?.voices.filter(({ isMine }) => isMine).map(({ id }) => id)).toEqual(["p2", "p1"]);
  });

  it("saves the voice by itself when the user keeps the sample", async () => {
    const token = await link(RAHIM);
    const sampleId = randomUUID();
    await clone(RAHIM, "Hello", sampleId);
    for (const answer of [json({ text: "words" }), json({ id: "p1" }), sound("hello")]) await answerNext(token, RAHIM, answer);
    // There is nothing left to decide.
    expect(await readQueue(RAHIM)).toEqual([]);
    expect((await readComputerWorkspace(RAHIM))?.voices[0]).toMatchObject({ id: "p1", name: "My voice", isSaved: true, sampleId });
  });

  it("chooses the downloaded speech-to-text model when VoiceStudio looks for another one", async () => {
    const token = await link(RAHIM);
    await clone(RAHIM, "Hello");
    const first = await answerNext(token, RAHIM, NO_MODEL);
    // The same answer again is not taken for the next one.
    await takeAnswer(RAHIM, first.id, NO_MODEL);
    const models = [
      { repo_id: "large", role: "ASR", installed: false, engines: ["faster-whisper"] },
      { repo_id: "small", role: "ASR", installed: true, engines: ["faster-whisper"] },
    ];
    expect(await answerNext(token, RAHIM, json({ models }))).toMatchObject({ method: "GET", path: "/models", body: null });
    const chosen = await answerNext(token, RAHIM, json({}));
    expect(chosen.path).toBe("/engines/select");
    expect(JSON.parse(Buffer.from(chosen.body!, "base64").toString())).toMatchObject({ family: "asr", model_id: "small" });
    expect((await answerNext(token, RAHIM, json({ text: "words" }))).path).toBe("/v1/audio/transcriptions");
    await answerNext(token, RAHIM, json({ id: "p1" }));
    await answerNext(token, RAHIM, sound("hello"));
    expect(await listGenerations(RAHIM)).toMatchObject([{ voiceId: "p1" }]);
  });

  it.each([
    ["there is no speech-to-text model", [NO_MODEL, json({ models: [] })], "speech-to-text model"],
    ["nobody speaks in the sample", [json({ text: " " })], "No speech was found"],
    ["VoiceStudio refuses the sample", [json({ text: "words" }), json({ detail: "Sample too noisy" }, 422)], "Sample too noisy"],
  ])("says so when %s, and saves no voice", async (_, answers, reason) => {
    const token = await link(RAHIM);
    await clone(RAHIM, "Hello");
    for (const answer of answers) await answerNext(token, RAHIM, answer);
    const [job] = await readQueue(RAHIM);
    expect(JSON.stringify(job!.problem)).toContain(reason);
    expect(job!.clone?.voiceId).toBeNull();
    expect((await readComputerWorkspace(RAHIM))?.voices.some(({ isMine }) => isMine)).toBe(false);
    expect(await savedFiles()).toEqual([]);
  });

  it("keeps the voice when only the text could not be spoken", async () => {
    const token = await link(RAHIM);
    await clone(RAHIM, "Hello");
    await answerNext(token, RAHIM, json({ text: "words" }));
    await answerNext(token, RAHIM, json({ id: "p1" }));
    await answerNext(token, RAHIM, json({ detail: "CUDA out of memory" }, 500));
    expect(await readQueue(RAHIM)).toMatchObject([{ isFinished: false, clone: { voiceId: "p1" } }]);
    expect(JSON.stringify((await readQueue(RAHIM))[0]!.problem)).toContain("CUDA out of memory");
    expect((await readComputerWorkspace(RAHIM))?.voices[0]?.id).toBe("p1");
  });

  it("forgets the sample of a voice that was cancelled", async () => {
    const token = await link(RAHIM);
    await clone(RAHIM, "Hello");
    const [task] = (await ask(token)).tasks;
    await removeJob(RAHIM, (await readQueue(RAHIM))[0]!.id);
    await takeAnswer(RAHIM, task!.id, json({ text: "words" }));
    expect(await readQueue(RAHIM)).toEqual([]);
    expect(await savedFiles()).toEqual([]);
  });
});

describe("asking the computer something", () => {
  it("passes the question on and gives the answer back", async () => {
    const token = await link(RAHIM);
    await expect(askComputer(RAHIM, "/engines/tts", { timeoutMs: 5_000 })).rejects.toThrow("not connected");
    await ask(token);

    const answered = askComputer(RAHIM, "/models/install", { method: "POST", body: new Blob(['{"a":1}'], { type: "application/json" }), timeoutMs: 5_000 });
    await vi.waitFor(async () => expect((await ask(token)).tasks).toHaveLength(1));
    const [task] = (await ask(token)).tasks;
    expect(task).toMatchObject({ method: "POST", path: "/models/install", type: "application/json" });
    expect(Buffer.from(task!.body!, "base64").toString()).toBe('{"a":1}');
    await takeAnswer(RAHIM, task!.id, { status: 200, type: "application/json", problem: null, body: Buffer.from('{"ok":true}') });
    expect(await (await answered).json()).toEqual({ ok: true });
    expect((await ask(token)).tasks).toEqual([]);
  });

  it("says so when nobody answers", async () => {
    const token = await link(RAHIM);
    await ask(token);
    await expect(askComputer(RAHIM, "/engines/tts", { timeoutMs: 700 })).rejects.toThrow("too long");
  });
});

describe("files on the computer", () => {
  const folder = { id: "0123456789ab", name: "Recordings" };

  it("shows the chosen folders, and whether the helper is new enough", async () => {
    const token = await link(RAHIM);
    await ask(token);
    expect(await readComputerView(RAHIM)).toMatchObject({ folders: null, hasOldHelper: true });
    await ask(token, "off", [], { version: HELPER.version, folders: [folder] });
    expect(await readComputerView(RAHIM)).toMatchObject({ folders: [folder], hasOldHelper: false });
  });

  it("brings a list and a part of a file from there, and leaves nothing behind", async () => {
    const token = await link(RAHIM);
    // VoiceStudio does not have to be on for it.
    await ask(token, "off");
    const wanted = { folder: folder.id, path: "" };
    const answerWith = async (answer: Partial<HelperAnswer>) => {
      let task: HelperTask | undefined;
      await vi.waitFor(async () => expect((task = (await ask(token, "off")).tasks[0])).toBeDefined());
      await takeAnswer(RAHIM, task!.id, { status: 200, type: null, problem: null, body: Buffer.alloc(0), ...answer });
      return { path: task!.path, asked: JSON.parse(Buffer.from(task!.body!, "base64").toString()) as unknown };
    };

    const listing = { entries: [{ name: "a.mp3", isFolder: false, bytes: 3 }], isCut: false };
    const listed = listShared(RAHIM, wanted);
    expect(await answerWith({ body: Buffer.from(JSON.stringify(listing)) })).toEqual({ path: "/shared/list", asked: wanted });
    expect(await listed).toEqual(listing);

    const read = readSharedPart(RAHIM, { ...wanted, path: "a.mp3", from: 1 });
    expect(await answerWith({ body: Buffer.from("bc") })).toEqual({ path: "/shared/read", asked: { ...wanted, path: "a.mp3", from: 1 } });
    expect(Buffer.from(await read).toString()).toBe("bc");

    const refused = expect(listShared(RAHIM, wanted)).rejects.toThrow("no longer there");
    await answerWith({ status: 404 });
    await refused;
    const left = (await readdir(env.DATA_DIR, { recursive: true })).filter((file) => /computer-(calls|answers).*\.json$/.test(file));
    expect(left).toEqual([]);
  });
});

it("remembers the voices and models, with the chosen model first", async () => {
  await link(RAHIM);
  const voice = { id: "p1", name: "Mine", isMine: true, isReady: true, gender: null, previewUrl: "http://127.0.0.1:3900/x" };
  await saveLists(RAHIM, { ready: ["omnivoice", "supertonic3"], voices: [voice], canListen: true });
  expect((await connectComputer(RAHIM))?.models).toEqual(["omnivoice", "supertonic3"]);
  expect((await readComputerView(RAHIM))?.hasFreshLists).toBe(true);
});

it("asks for the voices again when one of them is gone", async () => {
  const token = await link(RAHIM);
  await saveLists(RAHIM, { ready: ["omnivoice"], voices: [], canListen: true });
  await speak(RAHIM, "Hello.");
  const gone = { status: 400, type: "application/json", problem: null, body: Buffer.from('{"error":{"code":"voice_not_found","message":"There is no voice named p1."}}') };
  await takeAnswer(RAHIM, (await ask(token)).tasks[0]!.id, gone);
  expect((await readQueue(RAHIM))[0]?.problem).toBe("This voice is no longer in VoiceStudio. Choose another one.");
  expect((await readComputerView(RAHIM))?.hasFreshLists).toBe(false);
});

it("offers only the models that are on the computer, and asks again when there are none", async () => {
  await link(RAHIM);
  await saveLists(RAHIM, { ready: [], voices: [], canListen: true });
  expect((await readComputerWorkspace(RAHIM))?.models).toEqual([]);
  expect((await readComputerView(RAHIM))?.hasFreshLists).toBe(false);
  await saveLists(RAHIM, { ready: ["omnivoice"], voices: [], canListen: false });
  expect((await readComputerWorkspace(RAHIM))?.models.map(({ id }) => id)).toEqual(["omnivoice"]);
  expect((await readComputerView(RAHIM))?.canListen).toBe(false);
});
