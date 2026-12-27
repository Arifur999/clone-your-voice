import { readFileSync, statSync } from "node:fs";
import { expect, it } from "vitest";
import { UI_LANGUAGES } from "./i18n/language";
import { CHAPTERS } from "./welcome";
import { WELCOME_MEDIA } from "./welcomeMedia";

const LANGUAGES = UI_LANGUAGES.map(({ code }) => code);
const toSeconds = (time: string) => time.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);

it.each(LANGUAGES)("has the recordings and the video of the welcome page in %s", (language) => {
  for (const file of [`sample-${language}.mp3`, `clone-${language}.mp3`, `${language}.mp4`, `${language}.jpg`]) {
    expect(statSync(`public/learn/${file}`).size).toBeGreaterThan(10_000);
  }
  const { sample, clone } = WELCOME_MEDIA[language];
  for (const { text, peaks } of [sample, clone]) {
    expect(text.length).toBeGreaterThan(20);
    expect(Math.max(...peaks)).toBe(1);
    expect(Math.min(...peaks)).toBeGreaterThanOrEqual(0);
  }
});

it.each(LANGUAGES)("knows where each part of the video starts in %s", (language) => {
  const starts = CHAPTERS.map(({ id }) => WELCOME_MEDIA[language].chapters[id] ?? NaN);
  expect(starts).toEqual([...starts].sort((a, b) => a - b));
  expect(starts[0]).toBeGreaterThan(0);
});

it.each(LANGUAGES)("has subtitles in %s that follow each other", (language) => {
  const lines = readFileSync(`public/learn/${language}.vtt`, "utf8").split(/\r?\n/);
  expect(lines[0]).toBe("WEBVTT");
  const times = lines.filter((line) => line.includes("-->")).map((line) => line.split(" --> ").map(toSeconds));
  expect(times.length).toBeGreaterThan(20);
  times.forEach(([from = NaN, to = NaN], index) => {
    expect(to).toBeGreaterThan(from);
    expect(from).toBeGreaterThanOrEqual((times[index - 1]?.[1] ?? 0) - 0.001);
  });
});
