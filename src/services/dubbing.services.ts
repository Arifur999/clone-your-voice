import "server-only";
import { planTimeline } from "@/lib/dub/planTimeline";
import { toDubLines } from "@/lib/dub/toDubLines";
import { parseTranslations } from "@/lib/dub/translation";
import type { AppText } from "@/lib/i18n/text";
import type { LanguageCode } from "@/lib/languages";
import { MAX_DUB_LINES, MAX_DUB_SECONDS } from "@/lib/limits";
import type { Connection, DubLine, SpeechOptions, TimedTranscript, Voice } from "@/types/tts.types";
import type { User } from "@/types/user.types";
import { assertRoom } from "./budget.services";
import { getSeconds, getSpeechSeconds, mixDub, toMp3 } from "./ffmpeg.services";
import { saveGeneration, type GenerateResult } from "./generations.services";
import { ProviderError, providerMethod } from "./providers";
import { speakPieces } from "./speakPieces.services";

// Dubbing has two steps, so the user can correct the translation before paying for speech:
// readLines (speech to text, then translate) and makeDub (speak each line, then mix).

export const LINES_PER_TRANSLATION = 60;

// An API that is overloaded often has room again a few seconds later. It does not charge for a
// request that it refuses, so a translation is tried again. Not for long, because Vercel ends the
// whole request after 5 minutes.
const RETRY_WAITS_MS = [2_000, 5_000, 10_000];
const MAX_RETRY_MS = 25_000;

const translateWhenFree = async (translate: () => Promise<string>, lastTryAt: number) => {
  for (const wait of RETRY_WAITS_MS) {
    try {
      return await translate();
    } catch (error) {
      const status = error instanceof ProviderError ? (error.httpStatus ?? 0) : 0;
      if ((status !== 429 && status < 500) || Date.now() + wait > lastTryAt) throw error;
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
  return translate();
};

interface ReadLinesInput {
  recording: File;
  from: LanguageCode;
  to: LanguageCode;
  transcriber: Connection;
  // Null when the user writes the translation.
  translator: Connection | null;
}

interface TranslateInput {
  translator: Connection;
  texts: string[];
  from: LanguageCode;
  to: LanguageCode;
}

export const translateLines = async ({ translator, texts, from, to }: TranslateInput) => {
  const translate = providerMethod(translator, "translate");
  const translations: string[] = [];
  const lastTryAt = Date.now() + MAX_RETRY_MS;
  for (let start = 0; start < texts.length; start += LINES_PER_TRANSLATION) {
    const batch = texts.slice(start, start + LINES_PER_TRANSLATION);
    const answer = parseTranslations(await translateWhenFree(() => translate(translator, { texts: batch, from, to }), lastTryAt), batch.length);
    if (!answer) throw new ProviderError({ key: "{api} did not translate every line.", values: { api: translator.name } });
    translations.push(...answer);
  }
  return translations;
};

export interface ReadLinesResult {
  lines: DubLine[];
  // Why the lines came back untranslated. The transcript is kept, because it is already paid for.
  translationProblem: AppText | null;
}

export const assertShorter = async (recording: Buffer, maxSeconds: number) => {
  if ((await getSeconds(recording)) <= maxSeconds) return;
  throw new ProviderError({ key: "Keep the recording under {minutes} minutes.", values: { minutes: maxSeconds / 60 } });
};

// The sentences of a recording, as lines that still need a translation.
export const toLines = (transcript: TimedTranscript): DubLine[] => {
  const lines = toDubLines(transcript);
  if (lines.length === 0) throw new ProviderError("No speech was found in that recording.");
  if (lines.length > MAX_DUB_LINES) {
    throw new ProviderError({ key: "That recording has over {count} sentences. Use a shorter one.", values: { count: MAX_DUB_LINES } });
  }
  return lines;
};

export const withTranslations = (lines: DubLine[], translations: string[]) => lines.map((line, index) => ({ ...line, translation: translations[index] ?? "" }));

export const translateDraft = async (lines: DubLine[], { translator, from, to }: Omit<TranslateInput, "texts" | "translator"> & { translator: Connection | null }): Promise<ReadLinesResult> => {
  const texts = lines.map((line) => line.text);
  // The same language on both sides gives the same words in another voice.
  if (from === to) return { lines: withTranslations(lines, texts), translationProblem: null };
  if (!translator) return { lines, translationProblem: null };
  try {
    return { lines: withTranslations(lines, await translateLines({ translator, texts, from, to })), translationProblem: null };
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    return { lines, translationProblem: error.text };
  }
};

export const readLines = async ({ recording, transcriber, ...languages }: ReadLinesInput): Promise<ReadLinesResult> => {
  const source = Buffer.from(await recording.arrayBuffer());
  await assertShorter(source, MAX_DUB_SECONDS);
  // Only the sound is sent, which is much smaller than a video.
  const audio = new File([new Uint8Array(await toMp3(source))], "audio.mp3", { type: "audio/mpeg" });
  const lines = toLines(await providerMethod(transcriber, "transcribeTimed")(transcriber, { audio, language: languages.from }));
  return translateDraft(lines, languages);
};

interface SpokenDub {
  // Null when it is gone. Then only the lines are saved.
  source: Buffer | null;
  // Of the source.
  seconds: number;
  lines: { start: number; text: string; voice: Pick<Voice, "id" | "name">; audio: Buffer }[];
  connection: Pick<Connection, "id" | "name">;
  modelId: string;
  keepsOriginal: boolean;
}

// Puts lines that are already spoken into the recording.
export const saveSpokenDub = async (user: User, { source, seconds, lines, connection, modelId, keepsOriginal }: SpokenDub) => {
  const timed: { start: number; seconds: number }[] = [];
  // One at a time, because each one starts ffmpeg and there can be hundreds.
  for (const { start, audio } of lines) timed.push({ start, seconds: await getSpeechSeconds(audio) });
  const clips = planTimeline(timed).map((place, index) => ({ ...place, audio: lines[index]!.audio }));
  const { mp3, video, videoProblem } = await mixDub({ source, seconds, keepsOriginal, clips });

  const text = lines.map((line) => line.text).join(" ");
  const id = await saveGeneration(
    user,
    {
      kind: "dub",
      text,
      characters: text.length,
      connectionId: connection.id,
      connectionName: connection.name,
      modelId,
      voiceId: lines[0]?.voice.id ?? "",
      voiceName: [...new Set(lines.map(({ voice }) => voice.name))].join(", "),
    },
    mp3,
    { video },
  );
  return { id, videoProblem };
};

interface MakeDubInput {
  recording: File;
  lines: (Pick<DubLine, "start" | "translation"> & { voice: Voice })[];
  connection: Connection;
  options: SpeechOptions;
  keepsOriginal: boolean;
}

// Like generateAudio: if a line fails, the finished ones are mixed and saved anyway.
export const makeDub = async (user: User, { recording, lines, connection, options, keepsOriginal }: MakeDubInput): Promise<GenerateResult> => {
  await assertRoom(user);
  const source = Buffer.from(await recording.arrayBuffer());
  // Read before any speech is paid for, so a broken file costs nothing.
  const seconds = await getSeconds(source);
  const { audio, stoppedBy } = await speakPieces(
    connection,
    options,
    lines.map(({ translation, voice }) => ({ text: translation, voice })),
  );
  const spoken = audio.map((clip, index) => ({ start: lines[index]!.start, text: lines[index]!.translation, voice: lines[index]!.voice, audio: clip }));
  const { id, videoProblem } = await saveSpokenDub(user, { source, seconds, lines: spoken, connection, modelId: options.modelId, keepsOriginal });
  return { id, piecesDone: audio.length, piecesTotal: lines.length, stoppedBy: stoppedBy ?? videoProblem };
};
