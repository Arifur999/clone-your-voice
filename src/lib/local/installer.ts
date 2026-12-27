import type { Computer } from "./computer";

export interface Installer {
  // The end of its name on VoiceStudio's download page. The version stands before it.
  file: string;
  megabytes: number;
}

const INSTALLERS = {
  windows: { file: "win-x64.exe", megabytes: 169 },
  appleMac: { file: "mac-arm64.dmg", megabytes: 187 },
  intelMac: { file: "mac-x64.dmg", megabytes: 192 },
  linux: { file: "linux-x64.AppImage", megabytes: 191 },
} satisfies Record<string, Installer>;

export const INSTALLER_FILES = Object.values(INSTALLERS).map(({ file }) => file);

// Null for a phone, or when the system is not known.
export const installerFor = ({ system, gpu }: Computer): Installer | null => {
  if (system === "mac") return gpu?.maker === "apple" ? INSTALLERS.appleMac : INSTALLERS.intelMac;
  return system === "windows" || system === "linux" ? INSTALLERS[system] : null;
};
