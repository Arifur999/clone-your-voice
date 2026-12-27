import "server-only";
import { randomUUID } from "node:crypto";
import type { AppText } from "@/lib/i18n/text";
import { LANGUAGE_CODES } from "@/lib/languages";
import { PIECE_LENGTH } from "@/lib/limits";
import { PROVIDERS } from "@/lib/providers/catalog";
import { joinMp3 } from "@/lib/tts/joinMp3";
import { splitText } from "@/lib/tts/splitText";
import { z } from "@/lib/zod";
import {
  GENERATION_KINDS,
  type AudioPart,
  type Connection,
  type EditableAudio,
  type Generation,
  type SpeechOptions,
  type Voice,
} from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { assertRoom, recordRemoval, recordSave } from "./budget.services";
import { changeTempo, checkTools } from "./ffmpeg.services";
import { speakPieces, type SpokenLine } from "./speakPieces.services";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// One generation is <id>.mp3 and <id>.json, plus <id>.mp4 for a dubbed video. The JSON is
// written last and deleted first, so a generation only shows up in the history while its
// audio exists. What its parts say is in generation-parts/<id>.json, because every list reads
// all of the others.

const generationSchema = z.object({
  id: z.uuid(),
  createdAt: z.iso.datetime(),
  kind: z.enum(GENERATION_KINDS),
  text: z.string(),
  characters: z.number(),
  connectionId: z.string(),
  connectionName: z.string(),
  modelId: z.string(),
  voiceId: z.string(),
  voiceName: z.string(),
  // Missing in files from before parts could be made again.
  speech: z.object({ language: z.enum(LANGUAGE_CODES), speed: z.number(), versionOf: z.uuid().nullable() }).nullable().default(null),
  // Missing in files from before dubbing existed.
  hasVideo: z.boolean().default(false),
  // Missing in files from before the app ran online.
  bytes: z.number().default(0),
});

const partsSchema = z.array(z.object({ voiceId: z.string(), voiceName: z.string(), text: z.string(), bytes: z.number(), isMade: z.boolean().default(true) })).min(1);

const generationsFolder = (user: User) => userKey(user, "generations");

// Ids come from URLs, and only a UUID may become part of a key.
const fileKey = (user: User, id: string, extension: "mp3" | "mp4" | "json") => `${generationsFolder(user)}/${z.uuid().parse(id)}.${extension}`;

const partsKey = (user: User, id: string) => userKey(user, "generation-parts", `${z.uuid().parse(id)}.json`);

export const getMediaKey = (user: User, id: string, extension: "mp3" | "mp4"): string | null =>
  z.uuid().safeParse(id).success ? fileKey(user, id, extension) : null;

export const listGenerations = async (user: User): Promise<Generation[]> =>
  (await storage.listJson(generationsFolder(user)))
    .map((item) => generationSchema.safeParse(item).data)
    .filter((item) => item !== undefined)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

// Null when it is gone, or was not made from a text.
export const readEditable = async (user: User, id: string): Promise<EditableAudio | null> => {
  if (!z.uuid().safeParse(id).success) return null;
  const [saved, savedParts] = await Promise.all([storage.readJson(fileKey(user, id, "json")), storage.readJson(partsKey(user, id))]);
  const generation = generationSchema.safeParse(saved).data;
  if (generation?.kind !== "speech" && generation?.kind !== "dialogue") return null;
  const { kind, connectionId, connectionName, modelId, voiceId, voiceName, text, bytes, speech } = generation;
  const parts = partsSchema.safeParse(savedParts).data;
  // Who said what in an old dialogue is not known.
  if (!parts && kind === "dialogue") return null;
  return {
    id,
    kind,
    firstId: speech?.versionOf ?? id,
    setup: { connectionId, connectionName, modelId, language: speech?.language ?? null, speed: speech?.speed ?? null },
    parts: parts ?? [{ voiceId, voiceName, text, bytes, isMade: true }],
  };
};

interface Extras {
  video?: Buffer | null;
  speech?: Generation["speech"];
  parts?: AudioPart[];
}

export const saveGeneration = async (
  user: User,
  details: Omit<Generation, "id" | "createdAt" | "hasVideo" | "bytes" | "speech">,
  mp3: Buffer,
  { video = null, speech = null, parts = [] }: Extras = {},
) => {
  const bytes = mp3.length + (video?.length ?? 0);
  const generation: Generation = { ...details, speech, id: randomUUID(), createdAt: new Date().toISOString(), hasVideo: video !== null, bytes };
  await storage.saveFile(fileKey(user, generation.id, "mp3"), mp3);
  if (video) await storage.saveFile(fileKey(user, generation.id, "mp4"), video);
  if (parts.length > 0) await storage.changeJson(partsKey(user, generation.id), () => parts);
  await storage.changeJson(fileKey(user, generation.id, "json"), () => generation);
  await recordSave(user, { files: video ? 2 : 1, bytes });
  return generation.id;
};

export const deleteGeneration = async (user: User, id: string) => {
  const key = fileKey(user, id, "json");
  const generation = generationSchema.safeParse(await storage.readJson(key)).data;
  await storage.remove(key);
  await storage.remove(fileKey(user, id, "mp3"), fileKey(user, id, "mp4"), partsKey(user, id));
  if (generation) await recordRemoval(user, generation.bytes);
};

// What speaks a text.
export interface SpeechSource {
  kind: EditableAudio["kind"];
  connection: Pick<Connection, "id" | "name">;
  options: SpeechOptions;
  // What the app does to the speed itself.
  tempo: number;
}

interface GenerateInput extends SpeechSource {
  connection: Connection;
  // Plain speech is a single line.
  lines: SpokenLine[];
}

export interface GenerateResult {
  // Of the saved audio.
  id: string;
  piecesDone: number;
  piecesTotal: number;
  // Why it stopped early. Null when everything was generated.
  stoppedBy: AppText | null;
}

const toHistoryText = (kind: SpeechSource["kind"], lines: SpokenText[]) =>
  kind === "dialogue" ? lines.map(({ voice, text }) => `${voice.name}: ${text}`).join("\n") : lines.map(({ text }) => text).join(" ");

export const atTempo = async (mp3: Buffer, tempo: number) => {
  if (tempo === 1) return mp3;
  // It is paid for, so it is saved at its normal speed rather than lost.
  return changeTempo(mp3, tempo).catch(() => mp3);
};

interface SpokenText {
  voice: Pick<Voice, "id" | "name">;
  text: string;
}

export interface SpokenPart extends SpokenText {
  // Null when the work stopped before it. Its text is kept, so it can be made later.
  audio: Buffer | null;
}

interface Speech extends SpeechSource {
  parts: SpokenPart[];
  // The text as it was written, when it was cut into parts.
  written?: SpokenText[];
  // The audio that this is a new version of.
  versionOf?: string | null;
}

export const saveSpeech = async (user: User, { kind, connection, options, tempo, parts, written = parts, versionOf = null }: Speech) => {
  const made = parts.filter(({ audio }) => audio !== null);
  const lines = made.length === parts.length ? written : made;
  const { mp3, sizes } = joinMp3(made.map(({ audio }) => audio).filter((audio) => audio !== null));
  return saveGeneration(
    user,
    {
      kind,
      text: toHistoryText(kind, lines),
      characters: lines.reduce((total, { text }) => total + text.length, 0),
      connectionId: connection.id,
      connectionName: connection.name,
      modelId: options.modelId,
      voiceId: lines[0]?.voice.id ?? "",
      voiceName: [...new Set(lines.map(({ voice }) => voice.name))].join(", "),
    },
    mp3,
    {
      speech: { language: options.language, speed: options.speed * tempo, versionOf },
      parts: parts.map((part) => {
        const { voice, text, audio } = part;
        return { voiceId: voice.id, voiceName: voice.name, text, bytes: sizes[made.indexOf(part)] ?? 0, isMade: audio !== null };
      }),
    },
  );
};

export const generateAudio = async (user: User, { kind, connection, options, tempo, lines }: GenerateInput): Promise<GenerateResult> => {
  await assertRoom(user);
  if (tempo !== 1) await checkTools();
  const pieceLength = PROVIDERS[connection.provider].pieceLength ?? PIECE_LENGTH;
  const pieces = lines.flatMap(({ voice, text }) => splitText(text, pieceLength).map((piece) => ({ voice, text: piece })));
  const { audio, stoppedBy } = await speakPieces(connection, options, pieces);

  const parts: SpokenPart[] = [];
  for (const [index, piece] of pieces.entries()) {
    const spoken = audio[index];
    parts.push({ ...piece, audio: spoken ? await atTempo(spoken, tempo) : null });
  }
  const id = await saveSpeech(user, { kind, connection, options, tempo, parts, written: lines });
  return { id, piecesDone: audio.length, piecesTotal: pieces.length, stoppedBy };
};
