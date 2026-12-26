import type { AppText } from "@/lib/i18n/text";
import { CLIP_SECONDS } from "@/lib/limits";

const QUIET_PEAK = 0.1;
const CLIPPED_LEVEL = 0.99;
const MAX_CLIPPED_SHARE = 0.001;

export interface ClipReport {
  seconds: number;
  isTooShort: boolean;
  // Things that make a clone worse but do not stop it.
  warnings: AppText[];
}

export const checkClip = (samples: Float32Array, sampleRate: number): ClipReport => {
  let peak = 0;
  let clipped = 0;
  for (const sample of samples) {
    const level = Math.abs(sample);
    if (level > peak) peak = level;
    if (level >= CLIPPED_LEVEL) clipped += 1;
  }

  const seconds = samples.length / sampleRate;
  const warnings: AppText[] = [];
  if (peak < QUIET_PEAK) warnings.push("This is very quiet. Move closer to the mic and record again.");
  if (clipped / samples.length > MAX_CLIPPED_SHARE) warnings.push("This is too loud and distorts. Move back from the mic and record again.");
  return { seconds, isTooShort: seconds < CLIP_SECONDS.min, warnings };
};
