import { guessGpuMemory, readMaker, readRendererName, readSystem, type Computer, type Gpu } from "./computer";

// What a web page may find out about the computer it is open on. Browser only.

const readGpu = (): Gpu | null => {
  const context = document.createElement("canvas").getContext("webgl");
  const names = context?.getExtension("WEBGL_debug_renderer_info");
  // Firefox gives the name without asking for the extension.
  const renderer: unknown = context?.getParameter(names?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER);
  const name = typeof renderer === "string" ? readRendererName(renderer) : null;
  return name ? { name, maker: readMaker(name), memoryGb: guessGpuMemory(name) } : null;
};

const readComputer = (): Computer => ({
  system: readSystem(navigator.userAgent),
  processor: null,
  threads: navigator.hardwareConcurrency || null,
  // Only Chrome and Edge tell it, and they may stop at 8.
  memoryGb: (navigator as { deviceMemory?: number }).deviceMemory ?? null,
  gpu: readGpu(),
  freeDiskGb: null,
});

let found: Computer | undefined;
export const readBrowserComputer = (): Computer => (found ??= readComputer());
