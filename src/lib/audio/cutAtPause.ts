// Silence between words is rarely shorter.
const PAUSE_SECONDS = 0.15;

interface Limits {
  least: number;
  most: number;
}

// Keeps the first seconds of a recording. It ends at the quietest moment between `least` and
// `most`, so it does not stop in the middle of a word.
export const cutAtPause = (samples: Float32Array, sampleRate: number, { least, most }: Limits): Float32Array => {
  if (samples.length <= most * sampleRate) return samples;

  const window = Math.round(PAUSE_SECONDS * sampleRate);
  let quietest = Infinity;
  let end = Math.round(most * sampleRate);
  for (let start = Math.round(least * sampleRate); start + window <= most * sampleRate; start += window) {
    const loudness = samples.subarray(start, start + window).reduce((sum, sample) => sum + Math.abs(sample), 0);
    if (loudness >= quietest) continue;
    quietest = loudness;
    end = start + Math.round(window / 2);
  }
  return samples.slice(0, end);
};
