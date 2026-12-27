import { describe, expect, it } from "vitest";
import { joinMp3 } from "./joinMp3";

// 0xFFFB 0x90 = MPEG-1 Layer III, 128 kbps, 44.1 kHz, no padding: 417 bytes a frame.
const FRAME_LENGTH = 417;
const frame = (fill: string) => {
  const buffer = Buffer.alloc(FRAME_LENGTH, fill);
  buffer.set([0xff, 0xfb, 0x90, 0x00]);
  return buffer;
};
const infoFrame = () => {
  const buffer = frame("\0");
  buffer.write("Info", 36, "latin1");
  return buffer;
};
// A 200-byte tag body: 200 = 1 * 128 + 72 in 7-bit groups.
const id3Tag = () => Buffer.concat([Buffer.from("ID3"), Buffer.from([4, 0, 0, 0, 0, 1, 72]), Buffer.alloc(200)]);

describe("joinMp3", () => {
  it("returns a single file untouched", () => {
    const file = Buffer.concat([id3Tag(), infoFrame(), frame("a")]);
    expect(joinMp3([file])).toEqual({ mp3: file, sizes: [file.length] });
  });

  it("keeps only the audio frames of each file, in order", () => {
    const first = Buffer.concat([id3Tag(), infoFrame(), frame("a"), frame("b")]);
    const second = Buffer.concat([id3Tag(), infoFrame(), frame("c")]);
    expect(joinMp3([first, second]).mp3.equals(Buffer.concat([frame("a"), frame("b"), frame("c")]))).toBe(true);
  });

  it("tells how long each file is in the result, so it can be cut out and joined again", () => {
    const { mp3, sizes } = joinMp3([Buffer.concat([id3Tag(), infoFrame(), frame("a"), frame("b")]), frame("c")]);
    expect(sizes).toEqual([2 * FRAME_LENGTH, FRAME_LENGTH]);
    const [first, second] = [mp3.subarray(0, sizes[0]), mp3.subarray(sizes[0])];
    expect(joinMp3([second, first]).mp3.equals(Buffer.concat([frame("c"), frame("a"), frame("b")]))).toBe(true);
  });

  it("does not drop a first frame that holds audio", () => {
    expect(joinMp3([frame("a"), frame("b")]).mp3.equals(Buffer.concat([frame("a"), frame("b")]))).toBe(true);
  });

  it("also drops the info frame of 24 kHz files", () => {
    // 0xFFF3 0xC4 = MPEG-2 Layer III, 128 kbps, 24 kHz: 384 bytes a frame.
    const lowRateFrame = (text: string) => {
      const buffer = Buffer.alloc(384, "x");
      buffer.set([0xff, 0xf3, 0xc4, 0x00]);
      buffer.write(text, 21, "latin1");
      return buffer;
    };
    const file = Buffer.concat([lowRateFrame("Info"), lowRateFrame("aaaa")]);
    expect(joinMp3([file, file]).mp3.equals(Buffer.concat([lowRateFrame("aaaa"), lowRateFrame("aaaa")]))).toBe(true);
  });

  it("passes through data it does not recognise", () => {
    expect(joinMp3([Buffer.from("abc"), Buffer.from("d")]).mp3.toString()).toBe("abcd");
  });
});
