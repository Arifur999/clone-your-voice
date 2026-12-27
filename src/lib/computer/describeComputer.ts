import type { AppText } from "@/lib/i18n/text";
import type { ComputerView, StudioPower } from "@/types/computer.types";

const POWER_TEXTS: Record<StudioPower, AppText> = {
  on: "VoiceStudio is on and ready.",
  starting: "VoiceStudio is starting. The first time it may take many minutes.",
  setup: "VoiceStudio waits for one click on that computer.",
  off: "VoiceStudio is off. It starts by itself when there is something to make.",
  missing: "VoiceStudio is not installed there yet.",
  broken: "VoiceStudio did not start. Open it on your computer to see what it says.",
};

// `isSilent` is true once it was asked for a while and did not answer.
export const describeComputer = ({ name, isOnline, lookSeconds, studio, install }: ComputerView, isSilent: boolean): { connection: AppText; power: AppText | null } => {
  const isInstalling = install !== null && !install.hasFailed;
  if (isOnline) return { connection: { key: "{name} is connected", values: { name } }, power: isInstalling ? "VoiceStudio is being installed there." : studio && POWER_TEXTS[studio] };
  return isSilent
    ? { connection: { key: "{name} does not answer", values: { name } }, power: "Turn the computer on and open the app Voice TTS there. What you send now waits until then." }
    : { connection: { key: "Connecting to {name}...", values: { name } }, power: { key: "It was resting. This can take up to {seconds} seconds.", values: { seconds: lookSeconds } } };
};
