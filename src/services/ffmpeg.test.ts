import { spawnSync } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { encodeWav } from "@/lib/audio/wav";
import { getSeconds, toMp3 } from "./ffmpeg.services";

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

// An upload like this is a list that points at another file on the computer.
it.skipIf(!hasFfmpeg).each([
  ["a concat list", (file: string) => `ffconcat version 1.0\nfile '${file}'\n`],
  ["a playlist", (file: string) => `#EXTM3U\n#EXT-X-TARGETDURATION:1\n#EXTINF:1,\n${file}\n#EXT-X-ENDLIST\n`],
])("does not follow %s to other files", async (_, makeList) => {
  const list = Buffer.from(makeList(path.join(folder, "secret.wav").replaceAll("\\", "/")));
  await expect(toMp3(list)).rejects.toThrow("could not be read");
  await expect(getSeconds(list)).rejects.toThrow("could not be read");
});
