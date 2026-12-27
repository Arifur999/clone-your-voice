export type ComputerSystem = "windows" | "mac" | "linux" | "phone";
export type GpuMaker = "nvidia" | "amd" | "intel" | "apple" | "other";

export interface Gpu {
  name: string;
  maker: GpuMaker;
  // Null when it could not be found out.
  memoryGb: number | null;
}

// What decides which voice models a computer can run. Null means "could not be found out".
export interface Computer {
  system: ComputerSystem | null;
  processor: string | null;
  threads: number | null;
  memoryGb: number | null;
  gpu: Gpu | null;
  freeDiskGb: number | null;
}

const MAKERS: [RegExp, GpuMaker][] = [
  [/nvidia|geforce|quadro|tesla|\brtx\b|\bgtx\b/i, "nvidia"],
  [/\bamd\b|radeon/i, "amd"],
  [/intel|\biris\b|\barc\b/i, "intel"],
  [/apple/i, "apple"],
];
export const readMaker = (name: string): GpuMaker => MAKERS.find(([pattern]) => pattern.test(name))?.[1] ?? "other";

// The memory of common cards. A browser only tells the name of the card, never its memory.
const LAPTOP_MEMORY: [RegExp, number][] = [
  [/RTX (4090|5080)/i, 16],
  [/RTX 5090/i, 24],
  [/RTX (4080|5070 Ti)/i, 12],
  [/RTX (4070|4060|5070|5060|3070)/i, 8],
  [/RTX (4050|3060|2060)/i, 6],
  [/RTX (3050)/i, 4],
];
const CARD_MEMORY: [RegExp, number][] = [
  [/RTX 5090/i, 32],
  [/RTX (4090|3090)/i, 24],
  [/RTX (5080|5070 Ti|4080|4070 Ti SUPER)/i, 16],
  [/RTX (5070|4070|3060(?! Ti))/i, 12],
  [/GTX 1080 Ti|RTX 2080 Ti/i, 11],
  [/RTX 3080/i, 10],
  [/RTX (5060|4060|3070|3060 Ti|3050|2080|2070)|GTX (1080|1070)/i, 8],
  [/RTX (4050|2060)|GTX (1660|1060)/i, 6],
  [/GTX (1650|1050 Ti|980|970)/i, 4],
  [/GTX (1050|960|950|750)|GT 1030/i, 2],
];
export const guessGpuMemory = (name: string): number | null =>
  (/laptop|mobile/i.test(name) ? LAPTOP_MEMORY : CARD_MEMORY).find(([pattern]) => pattern.test(name))?.[1] ?? null;

// "ANGLE (NVIDIA, NVIDIA GeForce GTX 1050 Ti (0x00001C82) Direct3D11 vs_5_0 ps_5_0, D3D11)" -> "NVIDIA GeForce GTX 1050 Ti"
export const readRendererName = (renderer: string): string | null => {
  const [, inside] = renderer.match(/^ANGLE \((.*)\)$/) ?? [];
  const card = inside ? (inside.split(", ")[1] ?? inside) : renderer;
  const name = card
    .replace(/^ANGLE Metal Renderer: /, "")
    .replace(/ \(0x[0-9a-f]+\)/i, "")
    .replace(/\/PCIe.*$/, "")
    .replace(/ (Direct3D|OpenGL|Vulkan|\(TM\)).*$/, "")
    .trim();
  // A computer without a graphics driver draws with its processor.
  return !name || /swiftshader|llvmpipe|basic render|software/i.test(name) ? null : name;
};

export const readSystem = (userAgent: string): ComputerSystem | null => {
  if (/android|iphone|ipad|mobile/i.test(userAgent)) return "phone";
  if (/windows/i.test(userAgent)) return "windows";
  if (/mac os/i.test(userAgent)) return "mac";
  return /linux|cros/i.test(userAgent) ? "linux" : null;
};
