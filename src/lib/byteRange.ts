export type ByteRange = { start: number; end: number };

// Parses "Range: bytes=start-end" for a file of `size` bytes. The browser needs ranges to
// seek in audio. Returns null for "send the whole file" and "invalid" for a 416 response.
export const parseByteRange = (header: string | null, size: number): ByteRange | "invalid" | null => {
  const match = header?.match(/^bytes=(\d*)-(\d*)$/);
  if (!match) return null;

  const [, from = "", to = ""] = match;
  if (!from && !to) return null;

  // "bytes=-500" means the last 500 bytes.
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  return start > end ? "invalid" : { start, end };
};
