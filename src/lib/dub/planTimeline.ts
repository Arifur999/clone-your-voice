// Faster than this sounds rushed.
const MAX_TEMPO = 1.35;
const MIN_GAP_SECONDS = 0.05;

interface Clip {
  // When the original line starts, and how long the new audio for it is.
  start: number;
  seconds: number;
}

export interface PlacedClip {
  start: number;
  // 1 is unchanged, 1.2 plays 20% faster.
  tempo: number;
}

// Places each dubbed line where the original was said. A line that is too long for its gap is
// sped up a little. If that is not enough, the next line waits, so voices never overlap.
export const planTimeline = (clips: Clip[]): PlacedClip[] => {
  let freeFrom = 0;
  return clips.map(({ start: wanted, seconds }, index) => {
    const start = Math.max(wanted, freeFrom);
    const next = clips[index + 1];
    const room = next ? next.start - start - MIN_GAP_SECONDS : Infinity;
    const tempo = seconds <= room ? 1 : Math.min(MAX_TEMPO, room > 0 ? seconds / room : MAX_TEMPO);
    freeFrom = start + seconds / tempo + MIN_GAP_SECONDS;
    return { start, tempo };
  });
};
