import file from "./helperFile.json";

interface HelperFile {
  version: string;
  bytes: number;
  sha256: string;
  // Null as long as Windows does not know who made it.
  signedBy: string | null;
}

// The Windows app Voice TTS, which the code calls the helper. helper/build.mjs and
// helper/sign.mjs write what is known about its file. An app that is older says so in its window.
export const HELPER: HelperFile = file;
export const HELPER_FILE = "/Voice-TTS.exe";

const toNumbers = (version: string) => version.split(".").map(Number);

// The first ones did not tell their version.
export const isOldHelper = (version: string | null) => {
  if (!version) return true;
  const own = toNumbers(version);
  const different = toNumbers(HELPER.version).map((part, index) => part - (own[index] ?? 0)).find((difference) => difference !== 0);
  return different !== undefined && different > 0;
};
