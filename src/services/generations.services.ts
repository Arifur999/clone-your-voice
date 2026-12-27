import "server-only";
import { randomUUID } from "node:crypto";
import type { AppText } from "@/lib/i18n/text";
import { PIECE_LENGTH } from "@/lib/limits";
import { PROVIDERS } from "@/lib/providers/catalog";
import { joinMp3 } from "@/lib/tts/joinMp3";
import { splitText } from "@/lib/tts/splitText";
import { z } from "@/lib/zod";
import { GENERATION_KINDS, type Connection, type Generation, type GenerationKind, type SpeechOptions, type Voice } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { assertRoom, recordRemoval, recordSave } from "./budget.services";
import { changeTempo, checkTools } from "./ffmpeg.services";
import { speakPieces, type SpokenLine } from "./speakPieces.services";
import { storage } from "./storage";
import { userKey } from "./userFolder";

// One generation is <id>.mp3 and <id>.json, plus <id>.mp4 for a dubbed video. The JSON is
// written last and deleted first, so a generation only shows up in the history while its
// audio exists.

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
  // Missing in files from before dubbing existed.
  hasVideo: z.boolean().default(false),
  // Missing in files from before the app ran online.
  bytes: z.number().default(0),
});

const generationsFolder = (user: User) => userKey(user, "generations");

// Ids come from URLs, and only a UUID may become part of a key.
const fileKey = (user: User, id: string, extension: "mp3" | "mp4" | "json") => `${generationsFolder(user)}/${z.uuid().parse(id)}.${extension}`;

export const getMediaKey = (user: User, id: string, extension: "mp3" | "mp4"): string | null =>
  z.uuid().safeParse(id).success ? fileKey(user, id, extension) : null;

export const listGenerations = async (user: User): Promise<Generation[]> =>
  (await storage.listJson(generationsFolder(user)))
    .map((item) => generationSchema.safeParse(item).data)
    .filter((item) => item !== undefined)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const saveGeneration = async (
  user: User,
  details: Omit<Generation, "id" | "createdAt" | "hasVideo" | "bytes">,
  mp3: Buffer,
  video: Buffer | null = null,
) => {
  const bytes = mp3.length + (video?.length ?? 0);
  const generation: Generation = { ...details, id: randomUUID(), createdAt: new Date().toISOString(), hasVideo: video !== null, bytes };
  await storage.saveFile(fileKey(user, generation.id, "mp3"), mp3);
  if (video) await storage.saveFile(fileKey(user, generation.id, "mp4"), video);
  await storage.changeJson(fileKey(user, generation.id, "json"), () => generation);
  await recordSave(user, { files: video ? 2 : 1, bytes });
  return generation.id;
};

export const deleteGeneration = async (user: User, id: string) => {
  const key = fileKey(user, id, "json");
  const generation = generationSchema.safeParse(await storage.readJson(key)).data;
  await storage.remove(key);
  await storage.remove(fileKey(user, id, "mp3"), fileKey(user, id, "mp4"));
  if (generation) await recordRemoval(user, generation.bytes);
};

interface GenerateInput {
  kind: Extract<GenerationKind, "speech" | "dialogue">;
  connection: Connection;
  options: SpeechOptions;
  tempo: number;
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

const toHistoryText = (kind: GenerateInput["kind"], lines: Speech["lines"]) =>
  kind === "dialogue" ? lines.map(({ voice, text }) => `${voice.name}: ${text}`).join("\n") : lines.map(({ text }) => text).join("\n\n");

export const atTempo = async (mp3: Buffer, tempo: number) => {
  if (tempo === 1) return mp3;
  // It is paid for, so it is saved at its normal speed rather than lost.
  return changeTempo(mp3, tempo).catch(() => mp3);
};

interface Speech {
  kind: GenerateInput["kind"];
  connectionId: string;
  connectionName: string;
  modelId: string;
  lines: { voice: Pick<Voice, "id" | "name">; text: string }[];
  audio: Buffer[];
}

export const saveSpeech = async (user: User, { audio, lines, kind, connectionId, connectionName, modelId }: Speech) =>
  saveGeneration(
    user,
    {
      kind,
      text: toHistoryText(kind, lines),
      characters: lines.reduce((total, { text }) => total + text.length, 0),
      connectionId,
      connectionName,
      modelId,
      voiceId: lines[0]?.voice.id ?? "",
      voiceName: [...new Set(lines.map(({ voice }) => voice.name))].join(", "),
    },
    joinMp3(audio),
  );

export const generateAudio = async (user: User, { kind, connection, options, tempo, lines }: GenerateInput): Promise<GenerateResult> => {
  await assertRoom(user);
  if (tempo !== 1) await checkTools();
  const pieceLength = PROVIDERS[connection.provider].pieceLength ?? PIECE_LENGTH;
  const pieces = lines.flatMap(({ voice, text }) => splitText(text, pieceLength).map((piece) => ({ voice, text: piece })));
  const { audio, stoppedBy } = await speakPieces(connection, options, pieces);

  const changed: Buffer[] = [];
  for (const piece of audio) changed.push(await atTempo(piece, tempo));
  const id = await saveSpeech(user, {
    kind,
    connectionId: connection.id,
    connectionName: connection.name,
    modelId: options.modelId,
    lines: stoppedBy ? pieces.slice(0, audio.length) : lines,
    audio: changed,
  });
  return { id, piecesDone: audio.length, piecesTotal: pieces.length, stoppedBy };
};
