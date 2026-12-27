"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { useT } from "@/components/shared/Language";
import type { ActionResult } from "@/types/tts.types";

// Runs a Server Action from a single button, where a toast is all the answer needed.
export function useQuickAction() {
  const t = useT();
  const [isPending, startTransition] = useTransition();

  const run = (action: () => Promise<ActionResult>) =>
    startTransition(async () => {
      const result = await action().catch(() => null);
      if (result?.status === "success") toast.success(t(result.message));
      else toast.error(t(result?.message ?? "Could not reach the app. Check that it is still running."));
    });

  return { run, isPending };
}
