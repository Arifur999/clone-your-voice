import { describe, expect, it } from "vitest";
import { checkClip } from "./checkClip";
import { encodeWav } from "./wav";

const RATE = 1000;
const tone = (seconds: number, level: number) => Float32Array.from({ length: seconds * RATE }, (_, i) => Math.sin(i / 3) * level);

describe("encodeWav", () => {
  it("writes a header that matches the data and limits loud samples", () => {
    const view = new DataView(encodeWav(new Float32Array([0, 1, -1, 5]), 44_100));
    const text = (offset: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => view.getUint8(offset + i)));
    expect([text(0), text(8), text(36)]).toEqual(["RIFF", "WAVE", "data"]);
    expect(view.byteLength).toBe(44 + 8);
    expect(view.getUint32(4, true)).toBe(view.byteLength - 8);
    expect(view.getUint32(24, true)).toBe(44_100);
    expect([44, 46, 48, 50].map((offset) => view.getInt16(offset, true))).toEqual([0, 32767, -32767, 32767]);
  });
});

describe("checkClip", () => {
  it("accepts a normal clip", () => {
    expect(checkClip(tone(30, 0.6), RATE)).toEqual({ seconds: 30, isTooShort: false, warnings: [] });
  });

  it("flags short, quiet and distorted clips", () => {
    expect(checkClip(tone(9, 0.6), RATE).isTooShort).toBe(true);
    expect(checkClip(tone(30, 0.05), RATE).warnings[0]).toContain("very quiet");
    expect(checkClip(tone(30, 3), RATE).warnings[0]).toContain("too loud");
  });
});
