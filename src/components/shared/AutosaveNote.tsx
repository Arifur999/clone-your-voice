"use client";

import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import type { useAutosave } from "@/hooks/useAutosave";

// How far it is, for next to what is saved by itself.
export function AutosaveNote({ isSaved, hasSaved, problem }: ReturnType<typeof useAutosave>) {
  const t = useT();
  if (problem) return <Message isError>{t("Your changes are not saved. {reason}", { reason: { text: problem } })}</Message>;
  return (
    <p className="text-sm text-muted-foreground" role="status">
      {!isSaved ? t("Saving...") : hasSaved && t("Saved")}
    </p>
  );
}
