import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { encodeWav } from "@/lib/audio/wav";
import { changeTempo, cutRecording, getSeconds, mixDub, toMp3 } from "./ffmpeg.services";

vi.mock("server-only", () => ({}));

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
let folder: string;
const wav = Buffer.from(encodeWav(new Float32Array(44_100).fill(0.2), 44_100));

beforeAll(async () => {
  folder = await mkdtemp(path.join(tmpdir(), "voice-tts-test-"));
  await writeFile(path.join(folder, "secret.wav"), wav);
});
afterAll(async () => rm(folder, { recursive: true, force: true }));

it.skipIf(!hasFfmpeg)("opens a normal recording", async () => {
  expect(await getSeconds(wav)).toBeCloseTo(1, 1);
  expect((await toMp3(wav)).length).toBeGreaterThan(1_000);
});

it.skipIf(!hasFfmpeg)("makes speech faster and slower", async () => {
  const mp3 = await toMp3(Buffer.from(encodeWav(new Float32Array(44_100 * 6).fill(0.2), 44_100)));
  expect(await getSeconds(await changeTempo(mp3, 1.2))).toBeCloseTo(5, 0);
  expect(await getSeconds(await changeTempo(mp3, 0.75))).toBeCloseTo(8, 0);
});

it.skipIf(!hasFfmpeg)("cuts a recording into small parts, each in a pause", async () => {
  // Five seconds of sound with silence from 1.4 to 1.7 and from 3 to 3.3.
  const rate = 44_100;
  const samples = new Float32Array(rate * 5).map((_, index) => Math.sin(index / 20) * 0.3);
  for (const [from, to] of [[1.4, 1.7], [3, 3.3]] as const) samples.fill(0, from * rate, to * rate);
  const parts = await cutRecording(Buffer.from(encodeWav(samples, rate)), { least: 1, most: 2 });

  expect(parts.length).toBe(3);
  const [first, second, third] = parts.map(({ start }) => start);
  expect(first).toBe(0);
  expect(second).toBeGreaterThan(1.4);
  expect(second).toBeLessThan(1.7);
  expect(third).toBeGreaterThan(3);
  expect(third).toBeLessThan(3.3);
  for (const { audio, seconds } of parts) expect(await getSeconds(audio)).toBeCloseTo(seconds, 0);
  expect(parts.reduce((sum, { seconds }) => sum + seconds, 0)).toBeCloseTo(5, 1);
  // Two minutes of it have to fit into an answer of 4.5 MB.
  expect((parts[0]!.audio.length / parts[0]!.seconds) * 120).toBeLessThan(1_500_000);
});

it.skipIf(!hasFfmpeg)("puts spoken lines at their place, also when the recording is gone", async () => {
  const clips = [{ start: 2, tempo: 1, audio: await toMp3(wav) }];
  const { mp3, video } = await mixDub({ source: wav, seconds: 1, keepsOriginal: true, clips });
  expect(await getSeconds(mp3)).toBeCloseTo(3, 0);
  expect(video).toBeNull();
  const alone = await mixDub({ source: null, seconds: 0, keepsOriginal: true, clips });
  expect(await getSeconds(alone.mp3)).toBeCloseTo(3, 0);
  expect(alone).toMatchObject({ video: null, videoProblem: null });
});

// An upload like this is a list that points at another file on the computer.
it.skipIf(!hasFfmpeg).each([
  ["a concat list", (file: string) => `ffconcat version 1.0\nfile '${file}'\n`],
  ["a playlist", (file: string) => `#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXTINF:1,\n${file}\n#EXT-X-ENDLIST\n`],
])("does not follow %s to other files", async (_, makeList) => {
  const list = Buffer.from(makeList(path.join(folder, "secret.wav").replaceAll("\\", "/")));
  await expect(toMp3(list)).rejects.toThrow("could not be read");
  await expect(getSeconds(list)).rejects.toThrow("could not be read");
});
