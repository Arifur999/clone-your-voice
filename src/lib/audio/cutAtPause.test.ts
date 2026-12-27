import { expect, it } from "vitest";
import { cutAtPause } from "./cutAtPause";

const RATE = 1_000;
const speech = (seconds: number) => new Float32Array(seconds * RATE).fill(0.5);

it("ends in the pause, not in the middle of a word", () => {
  const recording = speech(20).fill(0, 8 * RATE, 9 * RATE);
  const seconds = cutAtPause(recording, RATE, { least: 6, most: 11 }).length / RATE;
  expect(seconds).toBeGreaterThan(8);
  expect(seconds).toBeLessThan(9);
});

it("keeps a short recording whole", () => {
  expect(cutAtPause(speech(5), RATE, { least: 6, most: 11 })).toHaveLength(5 * RATE);
});

it("never keeps more than it may", () => {
  expect(cutAtPause(speech(30), RATE, { least: 6, most: 11 }).length).toBeLessThanOrEqual(11 * RATE);
});
