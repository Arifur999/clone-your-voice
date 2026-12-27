import { expect, it } from "vitest";
import { guessGpuMemory, readMaker, readRendererName, readSystem, type Computer } from "./computer";
import { rateModels, recommendListeningModel, recommendModel } from "./fit";
import { installerFor } from "./installer";
import { LISTENING_MODELS, LOCAL_MODELS } from "./models";

const computer = (changes: Partial<Computer>): Computer => ({ system: "windows", processor: null, threads: 8, memoryGb: 16, gpu: null, freeDiskGb: 100, ...changes });
const nvidia = (memoryGb: number) => ({ name: "NVIDIA", maker: "nvidia" as const, memoryGb });
const recommend = (changes: Partial<Computer>) => {
  const best = recommendModel(rateModels(computer(changes)));
  return best && [best.model.id, best.fit];
};

it.each([
  ["a 4 GB graphics card", { memoryGb: 15.9, gpu: nvidia(4) }, ["omnivoice-gguf", "good"]],
  ["a strong graphics card", { memoryGb: 32, gpu: nvidia(24) }, ["omnivoice", "good"]],
  ["no graphics card", { memoryGb: 8 }, ["omnivoice-gguf", "slow"]],
  ["a Mac with 16 GB", { system: "mac" as const, gpu: { name: "Apple M3", maker: "apple" as const, memoryGb: null } }, ["omnivoice", "good"]],
  ["little memory", { memoryGb: 4 }, ["pockettts", "good"]],
  ["a phone", { system: "phone" as const }, null],
])("recommends a model for %s", (_, changes, expected) => {
  expect(recommend(changes)).toEqual(expected);
});

it("lists every model once, also the ones that do not fit", () => {
  const rated = rateModels(computer({ memoryGb: 4 }));
  expect(new Set(rated.map(({ model }) => model.id)).size).toBe(LOCAL_MODELS.length);
  expect(rated.at(-1)?.fit).toBe("no");
});

it("recommends a smaller speech-to-text model for a small computer", () => {
  expect(recommendListeningModel(computer({ memoryGb: 8 }))).toBe(LISTENING_MODELS.small);
  expect(recommendListeningModel(computer({ gpu: nvidia(4) }))).toBe(LISTENING_MODELS.turbo);
});

it("reads the graphics card's name out of what a browser says", () => {
  const name = readRendererName("ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Ti (0x00001C82) Direct3D11 vs_5_0 ps_5_0, D3D11)");
  expect(name).toBe("NVIDIA GeForce GTX 1050 Ti");
  expect(readMaker(name!)).toBe("nvidia");
  expect(guessGpuMemory(name!)).toBe(4);
});

it.each([
  ["Windows", { system: "windows" as const }, "win-x64.exe"],
  ["a Mac with an Apple chip", { system: "mac" as const, gpu: { name: "Apple M3", maker: "apple" as const, memoryGb: null } }, "mac-arm64.dmg"],
  ["an older Mac", { system: "mac" as const }, "mac-x64.dmg"],
  ["a phone", { system: "phone" as const }, undefined],
])("knows VoiceStudio's installer for %s", (_, changes, file) => {
  expect(installerFor(computer(changes))?.file).toBe(file);
});

it("knows a phone from a computer", () => {
  expect(readSystem("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140")).toBe("windows");
  expect(readSystem("Mozilla/5.0 (Linux; Android 10; K) Chrome/140 Mobile")).toBe("phone");
});
