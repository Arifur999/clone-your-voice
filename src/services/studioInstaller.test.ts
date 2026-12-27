import { afterEach, expect, it, vi } from "vitest";
import { VOICE_STUDIO } from "@/lib/local/models";
import { findInstaller } from "./studioInstaller.services";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllGlobals());

const FILE = `${VOICE_STUDIO.site}/releases/download/v1.2.3/VoiceStudio-1.2.3-win-x64.exe`;
const github = (redirects: Record<string, string>) =>
  vi.stubGlobal("fetch", async (url: string) => new Response(null, redirects[url] ? { status: 302, headers: { location: redirects[url] } } : { status: 404 }));
const LATEST = { [VOICE_STUDIO.download]: `${VOICE_STUDIO.site}/releases/tag/v1.2.3` };

it("finds the installer of the newest version", async () => {
  github({ ...LATEST, [FILE]: "https://files.example/installer" });
  expect(await findInstaller("win-x64.exe")).toBe(FILE);
});

it("falls back to the download page when that file does not exist", async () => {
  github(LATEST);
  expect(await findInstaller("win-x64.exe")).toBe(VOICE_STUDIO.download);
});

it("falls back to the download page when GitHub does not answer", async () => {
  vi.stubGlobal("fetch", async () => {
    throw new TypeError("fetch failed");
  });
  expect(await findInstaller("win-x64.exe")).toBe(VOICE_STUDIO.download);
});
