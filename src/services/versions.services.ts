import "server-only";
import type { VersionPiece } from "@/lib/tts/version";
import type { Connection, EditableAudio, SpeechOptions, SpeechSetup } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { assertRoom } from "./budget.services";
import { checkTools } from "./ffmpeg.services";
import { atTempo, getMediaKey, readEditable, saveSpeech, type GenerateResult, type SpeechSource, type SpokenPart } from "./generations.services";
import { ProviderError } from "./providers/http";
import { speakPieces } from "./speakPieces.services";
import { storage } from "./storage";

// New versions of audio that was made before. The old audio always stays.

const cutParts = async (user: User, { id, parts }: EditableAudio): Promise<Buffer[]> => {
  const mp3 = await storage.readFile(getMediaKey(user, id, "mp3") ?? "");
  if (!mp3) return [];
  // Audio from before the app kept its parts is one single part.
  if (parts.length === 1) return [mp3];
  let from = 0;
  return parts.map(({ bytes }) => mp3.subarray(from, (from += bytes)));
};

// `spoken` holds the pieces that were made, in order. It may be short, when the work stopped
// halfway. The new version remembers what the rest says, so it can be made later.
export const saveVersion = async (user: User, source: SpeechSource, audioId: string, pieces: VersionPiece[], spoken: Buffer[]) => {
  // It may have been deleted while a computer was working. What is new is kept anyway.
  const old = await readEditable(user, audioId);
  const oldAudio = old ? await cutParts(user, old) : [];
  const waiting = [...spoken];

  const parts = pieces.map(({ voice, text, old: index }): SpokenPart => ({ voice, text, audio: (index === null ? waiting.shift() : oldAudio[index]) ?? null }));
  if (parts.every(({ audio }) => audio === null)) throw new ProviderError("This audio is no longer there. Go back and choose another.");
  return saveSpeech(user, { ...source, parts, versionOf: old?.firstId ?? null });
};

// Only leaves parts out. That costs nothing, and needs no API.
export const cutVersion = async (user: User, { id, kind, setup: { connectionName } }: EditableAudio, { connectionId, ...options }: SpeechSetup, pieces: VersionPiece[]) => {
  await assertRoom(user);
  return saveVersion(user, { kind, connection: { id: connectionId, name: connectionName }, options, tempo: 1 }, id, pieces, []);
};

interface VersionInput {
  audio: EditableAudio;
  connection: Connection;
  options: SpeechOptions;
  tempo: number;
  pieces: VersionPiece[];
}

export const makeVersion = async (user: User, { audio, connection, options, tempo, pieces }: VersionInput): Promise<GenerateResult> => {
  await assertRoom(user);
  if (tempo !== 1) await checkTools();
  const toSpeak = pieces.filter(({ old }) => old === null);
  const { audio: made, stoppedBy } = await speakPieces(connection, options, toSpeak);

  const spoken: Buffer[] = [];
  for (const piece of made) spoken.push(await atTempo(piece, tempo));
  const id = await saveVersion(user, { kind: audio.kind, connection, options, tempo }, audio.id, pieces, spoken);
  return { id, piecesDone: made.length, piecesTotal: toSpeak.length, stoppedBy };
};
