import "server-only";
import { VOICE_STUDIO } from "@/lib/local/models";
import { logger } from "@/lib/logger";

// Where GitHub sends somebody who asks for `url`, or null.
const readRedirect = async (url: string) => {
  const response = await fetch(url, { method: "HEAD", redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(10_000) });
  return response.headers.get("location");
};

// The address of the newest installer itself, so one click downloads it. It comes from GitHub,
// not through this app. When it cannot be found, the page that lists all the files.
export const findInstaller = async (file: string): Promise<string> => {
  try {
    const [, version] = (await readRedirect(VOICE_STUDIO.download))?.match(/\/tag\/v([\w.-]+)$/) ?? [];
    if (version) {
      const url = `${VOICE_STUDIO.site}/releases/download/v${version}/VoiceStudio-${version}-${file}`;
      // GitHub only sends on to a file that exists.
      if (await readRedirect(url)) return url;
    }
    logger.warn("VoiceStudio's installer was not found", { file, version: version ?? "unknown" });
  } catch (error) {
    logger.warn("GitHub could not be asked for VoiceStudio's installer", { reason: error instanceof Error ? error.name : "unknown" });
  }
  return VOICE_STUDIO.download;
};
