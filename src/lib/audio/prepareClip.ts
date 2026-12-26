import { CLIP_SECONDS } from "@/lib/limits";
import { checkClip, type ClipReport } from "./checkClip";
import { encodeWav } from "./wav";

const SAMPLE_RATE = 44_100;

export interface PreparedClip extends ClipReport {
  file: File;
  wasTrimmed: boolean;
}

const mixToMono = (audio: AudioBuffer): Float32Array => {
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
  return Float32Array.from({ length: audio.length }, (_, i) => channels.reduce((sum, channel) => sum + (channel[i] ?? 0), 0) / channels.length);
};

// Turns whatever the browser can play (MP3, M4A, a mic recording, a video's sound) into the
// one format every provider accepts for cloning: mono WAV. Browser only.
export const prepareClip = async (source: File): Promise<PreparedClip> => {
  const decoder = new OfflineAudioContext(1, 1, SAMPLE_RATE);
  const decoded = await decoder.decodeAudioData(await source.arrayBuffer());
  const mono = mixToMono(decoded);
  const samples = mono.subarray(0, CLIP_SECONDS.max * SAMPLE_RATE);

  return {
    ...checkClip(samples, SAMPLE_RATE),
    file: new File([encodeWav(samples, SAMPLE_RATE)], "voice-clip.wav", { type: "audio/wav" }),
    wasTrimmed: samples.length < mono.length,
  };
};
