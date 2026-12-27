import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { cutAtPause } from "@/lib/audio/cutAtPause";
import { encodeWav } from "@/lib/audio/wav";
import type { AppText } from "@/lib/i18n/text";
import { IS_CLOUD } from "@/lib/limits";
import { logger } from "@/lib/logger";
import { ProviderError } from "@/services/providers/http";

// Converts and mixes audio with the ffmpeg program. It has to be installed on the computer. On
// Vercel it comes with the app, see scripts/prepare-cloud.mjs.

const CLOUD_FOLDER = path.join(/* turbopackIgnore: true */ process.cwd(), "ffmpeg");
// There it only sees its own folder, and not the app's secrets.
const TOOLS = IS_CLOUD ? { folder: `${CLOUD_FOLDER}/`, env: { NODE_ENV: process.env.NODE_ENV, LD_LIBRARY_PATH: CLOUD_FOLDER } } : { folder: "", env: process.env };
// Vercel ends the whole request after 5 minutes, so there no single step may take long.
const TIMEOUT_MS = IS_CLOUD ? 45_000 : 0;

const SAMPLE_RATE = 44_100;
// The user's own recording, kept under a dub.
const QUIET_VOLUME = 0.12;

// Uploads are only opened as one of these. Other formats, such as playlists, are lists of
// files and addresses to open. Recent ffmpeg versions refuse most of those tricks themselves,
// and this keeps it so for every version.
const MEDIA_FORMATS = "mov,mp3,wav,matroska,webm,ogg,flac,aac,aiff,caf,amr,asf,avi,flv,mpeg,mpegts";
const openAsMedia = (file: string) => ["-format_whitelist", MEDIA_FORMATS, "-protocol_whitelist", "file", "-i", file];

const execute = promisify(execFile);

const runTool = async (tool: "ffmpeg" | "ffprobe", folder: string, args: string[]) => {
  try {
    const { stdout } = await execute(`${TOOLS.folder}${tool}`, ["-v", "error", ...args], {
      cwd: folder,
      env: TOOLS.env,
      timeout: TIMEOUT_MS,
      windowsHide: true,
      maxBuffer: 1024 * 1024,
    });
    return stdout.trim();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new ProviderError("ffmpeg is not installed on the computer that runs this app. Install it from ffmpeg.org, then restart the app.");
    }
    if ((error as { killed?: boolean }).killed) throw new ProviderError("This file takes too long to convert here. Use a shorter or smaller one.");
    logger.warn("Audio conversion failed", { tool, reason: String((error as { stderr?: string }).stderr).slice(-300) });
    throw new ProviderError("This file could not be read. It may be damaged, or have no sound in it.");
  }
};

const ffmpeg = async (folder: string, ...args: string[]) => runTool("ffmpeg", folder, ["-y", ...args]);

export const checkTools = async () => {
  for (const tool of ["ffmpeg", "ffprobe"] as const) await runTool(tool, tmpdir(), ["-version"]);
};

// ffmpeg works on files, so each job gets a folder that is always removed afterwards.
const inTempFolder = async <T>(job: (folder: string) => Promise<T>): Promise<T> => {
  const folder = await mkdtemp(path.join(/* turbopackIgnore: true */ tmpdir(), "voice-tts-"));
  try {
    return await job(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
};

const convert = async (input: Buffer, output: string, args: string[]) =>
  inTempFolder(async (folder) => {
    await writeFile(path.join(folder, "input"), input);
    await ffmpeg(folder, ...openAsMedia("input"), "-vn", ...args, output);
    return readFile(path.join(folder, output));
  });

// Also takes the sound out of a video.
export const toMp3 = async (input: Buffer) => convert(input, "output.mp3", ["-ar", String(SAMPLE_RATE), "-b:a", "128k"]);

// Faster or slower, at the same pitch.
export const changeTempo = async (mp3: Buffer, tempo: number) =>
  convert(mp3, "output.mp3", ["-af", `atempo=${tempo.toFixed(4)}`, "-ar", String(SAMPLE_RATE), "-b:a", "128k"]);

// Smaller than WAV, and nothing of a voice is lost.
export const toFlac = async (input: Buffer) => convert(input, "output.flac", ["-ac", "1", "-ar", String(SAMPLE_RATE), "-sample_fmt", "s16"]);
export const toWav = async (input: Buffer) => convert(input, "output.wav", ["-ac", "1", "-ar", String(SAMPLE_RATE), "-c:a", "pcm_s16le"]);

export const toSpeechWav = async (input: Buffer, maxSeconds: number) =>
  convert(input, "output.wav", ["-ac", "1", "-ar", "24000", "-c:a", "pcm_s16le", "-t", String(maxSeconds)]);

const readSamples = async (audio: Buffer, tempo = 1, rate = SAMPLE_RATE) => {
  const raw = await convert(audio, "output.pcm", ["-af", `atempo=${tempo.toFixed(4)}`, "-ac", "1", "-ar", String(rate), "-f", "f32le"]);
  // Copied, because a Float32Array has to start at a multiple of 4 bytes.
  return new Float32Array(new Uint8Array(raw).buffer);
};

// The first seconds of a recording, up to a pause.
export const toShortWav = async (input: Buffer, seconds: Parameters<typeof cutAtPause>[2]) =>
  Buffer.from(encodeWav(cutAtPause(await readSamples(input), SAMPLE_RATE, seconds), SAMPLE_RATE));

// Models that write down speech do not hear more than this.
const LISTENING_RATE = 16_000;
// Shorter than any word.
const SHORTEST_PART_SECONDS = 0.3;

export interface RecordingPart {
  audio: Buffer;
  start: number;
  seconds: number;
}

// The sound of a recording in small MP3s, each cut in a pause. A linked computer gets them one by
// one, because Vercel lets no answer be bigger than 4.5 MB.
export const cutRecording = async (input: Buffer, seconds: Parameters<typeof cutAtPause>[2]): Promise<RecordingPart[]> => {
  const samples = await readSamples(input, 1, LISTENING_RATE);
  const parts: RecordingPart[] = [];
  let from = 0;
  while (from < samples.length) {
    const part = cutAtPause(samples.subarray(from), LISTENING_RATE, seconds);
    const isLongEnough = part.length >= SHORTEST_PART_SECONDS * LISTENING_RATE;
    if (isLongEnough) {
      const audio = await convert(Buffer.from(encodeWav(part, LISTENING_RATE)), "output.mp3", ["-ac", "1", "-ar", String(LISTENING_RATE), "-b:a", "48k"]);
      parts.push({ audio, start: from / LISTENING_RATE, seconds: part.length / LISTENING_RATE });
    }
    from += part.length;
  }
  return parts;
};

export const getSpeechSeconds = async (audio: Buffer) => (await readSamples(audio)).length / SAMPLE_RATE;

export const getSeconds = async (input: Buffer) => {
  const written = await inTempFolder(async (folder) => {
    await writeFile(path.join(folder, "input"), input);
    return Number(await runTool("ffprobe", folder, ["-show_entries", "format=duration", "-of", "csv=p=0", ...openAsMedia("input")]));
  });
  // Browsers leave the length out of what they record, so then the sound itself is measured.
  return written > 0 ? written : getSpeechSeconds(input);
};

export interface MixClip {
  audio: Buffer;
  start: number;
  tempo: number;
}

interface DubMix {
  // Null when there is only the speech.
  source: Buffer | null;
  clips: MixClip[];
  seconds: number;
  keepsOriginal: boolean;
}

// Browsers play H.264. Anything else, such as HEVC from a phone, is converted.
const videoArgs = (codec: string) =>
  codec === "h264" ? ["-c:v", "copy"] : ["-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p"];

interface Dub {
  mp3: Buffer;
  // Null for an audio file, or when the video could not be made.
  video: Buffer | null;
  videoProblem: AppText | null;
}

// Puts the clips on one track and lays it over the source. The speech is paid for by now, so
// the sound is kept even when the video fails.
export const mixDub = async ({ source, clips, seconds, keepsOriginal }: DubMix): Promise<Dub> => {
  const spoken: { samples: Float32Array; offset: number }[] = [];
  for (const { audio, start, tempo } of clips) {
    spoken.push({ samples: await readSamples(audio, tempo), offset: Math.round(start * SAMPLE_RATE) });
  }
  const track = new Float32Array(Math.max(Math.ceil(seconds * SAMPLE_RATE), ...spoken.map(({ samples, offset }) => offset + samples.length)));
  for (const { samples, offset } of spoken) track.set(samples, offset);

  return inTempFolder(async (folder) => {
    if (source) await writeFile(path.join(folder, "source"), source);
    await writeFile(path.join(folder, "track.wav"), new Uint8Array(encodeWav(track, SAMPLE_RATE)));

    const mix = `[1:a:0]volume=${QUIET_VOLUME}[original];[0:a][original]amix=inputs=2:duration=longest:normalize=0[mixed]`;
    const mixArgs = source && keepsOriginal ? [...openAsMedia("source"), "-filter_complex", mix, "-map", "[mixed]"] : [];
    await ffmpeg(folder, ...openAsMedia("track.wav"), ...mixArgs, "-ar", String(SAMPLE_RATE), "-b:a", "192k", "dub.mp3");
    const mp3 = await readFile(path.join(folder, "dub.mp3"));
    if (!source) return { mp3, video: null, videoProblem: null };

    // "V" leaves out the cover picture that some MP3s carry.
    const codec = await runTool("ffprobe", folder, ["-select_streams", "V:0", "-show_entries", "stream=codec_name", "-of", "csv=p=0", ...openAsMedia("source")]);
    if (!codec) return { mp3, video: null, videoProblem: null };
    try {
      await ffmpeg(folder, ...openAsMedia("source"), ...openAsMedia("dub.mp3"), "-map", "0:V:0", "-map", "1:a", ...videoArgs(codec), "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "dub.mp4");
      return { mp3, video: await readFile(path.join(folder, "dub.mp4")), videoProblem: null };
    } catch (error) {
      if (!(error instanceof ProviderError)) throw error;
      return { mp3, video: null, videoProblem: { key: "Only the sound could be made. {reason}", values: { reason: { text: error.text } } } };
    }
  });
};
