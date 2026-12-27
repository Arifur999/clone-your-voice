"use client";

import { useSyncExternalStore } from "react";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { useDesktop } from "@/hooks/useDesktop";
import type { AppText } from "@/lib/i18n/text";
import { readBrowserComputer } from "@/lib/local/browserComputer";
import { LinkComputer } from "./LinkComputer";
import { StepsElsewhere } from "./StepsElsewhere";

const never = () => () => {};

// `reason` is why it does not work on a Mac or with Linux.
export function LinkStep({ reason }: { reason: AppText }) {
  const t = useT();
  const computer = useSyncExternalStore(never, readBrowserComputer, () => null);
  const isInApp = useDesktop() !== null;
  if (!computer) return <PageSkeleton />;
  // ConnectDesktop is on top of the page then, and does it in one click.
  if (isInApp) return null;

  // The app only exists for Windows. Somebody on a phone may have one at home.
  if (computer.system !== "mac" && computer.system !== "linux") return <LinkComputer />;
  return (
    <div className="space-y-6 rounded-lg border p-5">
      <Message>{t(reason)}</Message>
      <StepsElsewhere computer={computer} />
    </div>
  );
}
