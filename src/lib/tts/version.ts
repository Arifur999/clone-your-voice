import type { EditableAudio, SpeechSetup, SpokenSetup } from "@/types/tts.types";
import { splitText } from "./splitText";

// A new version of audio that was made before. Whatever did not change is taken from the old
// audio, so only the rest is spoken, and paid for, again.

export interface WantedPart {
  voiceId: string;
  text: string;
  // The part of the old audio that it was. Null for one that is not in it.
  old: number | null;
  // Spoken again even when nothing changed, because it did not sound right.
  isAgain: boolean;
}

interface Speaker {
  id: string;
  name: string;
}

export interface VersionPiece {
  voice: Speaker;
  text: string;
  // The old part that is used again. Null for a piece that has to be spoken.
  old: number | null;
}

// What is not known about old audio cannot be a difference.
const isSameSetup = (old: SpokenSetup, wanted: SpeechSetup) =>
  old.connectionId === wanted.connectionId &&
  old.modelId === wanted.modelId &&
  (old.language ?? wanted.language) === wanted.language &&
  (old.speed ?? wanted.speed) === wanted.speed;

// The old part, when it can be used as it is.
const findSame = ({ setup, parts }: EditableAudio, wanted: SpeechSetup, { old, voiceId, text, isAgain }: WantedPart) => {
  const part = old === null || isAgain ? undefined : parts[old];
  return part?.isMade && part.voiceId === voiceId && part.text === text.trim() && isSameSetup(setup, wanted) ? part : undefined;
};

export const isUnchanged = (audio: EditableAudio, wanted: SpeechSetup, part: WantedPart) => findSame(audio, wanted, part) !== undefined;

export const planVersion = (audio: EditableAudio, wanted: SpeechSetup, parts: WantedPart[], voices: Speaker[], pieceLength: number): VersionPiece[] =>
  parts.flatMap((part): VersionPiece[] => {
    const same = findSame(audio, wanted, part);
    if (same) return [{ voice: { id: same.voiceId, name: same.voiceName }, text: same.text, old: part.old }];
    const voice = voices.find(({ id }) => id === part.voiceId);
    if (!voice) return [];
    return splitText(part.text, pieceLength).map((text) => ({ voice, text, old: null }));
  });
