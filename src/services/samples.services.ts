import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "@/lib/zod";
import type { SavedSample } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { assertRoom, recordRemoval, recordSave } from "./budget.services";
import { getSeconds, toFlac, toWav } from "./ffmpeg.services";
import { ProviderError } from "./providers/http";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// Voice samples that a user keeps, so they give their voice once and clone it with any API or
// model later. One sample is samples/<id>.flac, which loses nothing, and <id>.json, written last.

const MAX_SAMPLES = 20;

const sampleSchema = z.object({ id: z.uuid(), name: z.string(), createdAt: z.iso.datetime(), seconds: z.number(), bytes: z.number() });

const samplesFolder = (user: User) => userKey(user, "samples");
const sampleKey = (user: User, id: string, extension: "flac" | "json") => `${samplesFolder(user)}/${z.uuid().parse(id)}.${extension}`;

export const getSampleKey = (user: User, id: string): string | null => (z.uuid().safeParse(id).success ? sampleKey(user, id, "flac") : null);

// The newest first.
export const listSamples = async (user: User): Promise<SavedSample[]> =>
  (await storage.listJson(samplesFolder(user)))
    .map((item) => sampleSchema.safeParse(item).data)
    .filter((item) => item !== undefined)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(({ id, name, seconds }) => ({ id, name, seconds }));

export const saveSample = async (user: User, { name, clip }: { name: string; clip: File }) => {
  await assertRoom(user);
  if ((await listSamples(user)).length >= MAX_SAMPLES) {
    throw new ProviderError({ key: "You can keep up to {maximum} voice samples. Delete one first.", values: { maximum: MAX_SAMPLES } });
  }
  const flac = await toFlac(Buffer.from(await clip.arrayBuffer()));
  const sample = { id: randomUUID(), name, createdAt: new Date().toISOString(), seconds: Math.round(await getSeconds(flac)), bytes: flac.length };
  await storage.saveFile(sampleKey(user, sample.id, "flac"), flac);
  await storage.changeJson(sampleKey(user, sample.id, "json"), () => sample);
  await recordSave(user, { files: 1, bytes: flac.length });
  return sample.id;
};

// As a WAV, which every API takes.
export const readSample = async (user: User, id: string) => {
  const [details, flac] = await Promise.all([storage.readJson(sampleKey(user, id, "json")), storage.readFile(sampleKey(user, id, "flac"))]);
  const sample = sampleSchema.safeParse(details).data;
  if (!sample || !flac) throw new ProviderError("This voice sample is no longer there. Reload the page and choose another.");
  return { name: sample.name, clip: new File([new Uint8Array(await toWav(flac))], "voice-clip.wav", { type: "audio/wav" }) };
};

export const deleteSample = async (user: User, id: string) => {
  const key = sampleKey(user, id, "json");
  const sample = sampleSchema.safeParse(await storage.readJson(key)).data;
  await storage.remove(key);
  await storage.remove(sampleKey(user, id, "flac"));
  if (sample) await recordRemoval(user, sample.bytes);
};
