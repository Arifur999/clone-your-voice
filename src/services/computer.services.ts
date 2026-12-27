import "server-only";
import { execFile } from "node:child_process";
import { statfs } from "node:fs/promises";
import { arch, cpus, homedir, platform, totalmem } from "node:os";
import { promisify } from "node:util";
import { readMaker, type Computer, type ComputerSystem, type Gpu } from "@/lib/local/computer";

// Reads what this computer has, for the page that recommends a voice model. Only for the app on
// somebody's own computer: on Vercel it would describe Vercel's.

const GB = 1024 ** 3;
const toGb = (bytes: number) => Math.round((bytes / GB) * 10) / 10;

const SYSTEMS: Partial<Record<NodeJS.Platform, ComputerSystem>> = { win32: "windows", darwin: "mac", linux: "linux" };

const execute = promisify(execFile);

// The commands are fixed. Null when the program is missing or fails.
const ask = async (program: string, args: string[]) => {
  try {
    const { stdout } = await execute(program, args, { timeout: 10_000, windowsHide: true });
    return stdout.trim();
  } catch {
    return null;
  }
};

const readNvidia = async (): Promise<Gpu | null> => {
  const cards = await ask("nvidia-smi", ["--query-gpu=name,memory.total", "--format=csv,noheader,nounits"]);
  const [name, megabytes] = cards?.split("\n")[0]?.split(", ") ?? [];
  return name ? { name, maker: "nvidia", memoryGb: Math.round(Number(megabytes) / 102.4) / 10 || null } : null;
};

// Windows keeps the real memory in the registry. Its usual answer stops at 4 GB.
const WINDOWS_CARDS = `
Get-ChildItem 'HKLM:\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}' -ErrorAction SilentlyContinue |
  ForEach-Object { Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue } |
  Where-Object { $_.DriverDesc } |
  Sort-Object { [long]$_.'HardwareInformation.qwMemorySize' } -Descending |
  Select-Object -First 1 |
  ForEach-Object { "$($_.DriverDesc)|$($_.'HardwareInformation.qwMemorySize')" }`;

const readWindowsCard = async (): Promise<Gpu | null> => {
  const [name, bytes] = (await ask("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", WINDOWS_CARDS]))?.split("|") ?? [];
  return name ? { name, maker: readMaker(name), memoryGb: toGb(Number(bytes)) || null } : null;
};

const readGpu = async (processor: string | null): Promise<Gpu | null> => {
  if (platform() === "darwin") return arch() === "arm64" ? { name: processor ?? "Apple", maker: "apple", memoryGb: null } : null;
  return (await readNvidia()) ?? (platform() === "win32" ? await readWindowsCard() : null);
};

const readFreeDisk = async () => {
  try {
    // VoiceStudio keeps its models in the user's folder.
    const { bavail, bsize } = await statfs(homedir());
    return toGb(bavail * bsize);
  } catch {
    return null;
  }
};

const readNow = async (): Promise<Computer> => {
  const cores = cpus();
  const processor = cores[0]?.model.trim() || null;
  const [gpu, freeDiskGb] = await Promise.all([readGpu(processor), readFreeDisk()]);
  return { system: SYSTEMS[platform()] ?? null, processor, threads: cores.length || null, memoryGb: toGb(totalmem()), gpu, freeDiskGb };
};

// The page asks every few seconds while a model downloads, and nothing here changes that fast.
const KEEP_MS = 60_000;
let last: { at: number; computer: Promise<Computer> } | null = null;

export const readComputer = async (): Promise<Computer> => {
  if (!last || last.at + KEEP_MS < Date.now()) last = { at: Date.now(), computer: readNow() };
  return last.computer;
};
