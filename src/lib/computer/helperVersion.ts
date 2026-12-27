// The Windows app Voice TTS, which the code calls the helper. One that is older says so in its
// window. The version is the same as AssemblyVersion in helper/App.cs (checked in
// helperVersion.test.ts).
export const HELPER_VERSION = "1.1.0.0";
export const HELPER_FILE = "/Voice-TTS.exe";

const toNumbers = (version: string) => version.split(".").map(Number);

// The first ones did not tell their version.
export const isOldHelper = (version: string | null) => {
  if (!version) return true;
  const own = toNumbers(version);
  const different = toNumbers(HELPER_VERSION).map((part, index) => part - (own[index] ?? 0)).find((difference) => difference !== 0);
  return different !== undefined && different > 0;
};
