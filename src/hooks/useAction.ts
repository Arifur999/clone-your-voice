"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useT } from "@/components/shared/Language";
import type { ActionResult } from "@/types/tts.types";

// Runs a Server Action from a form: tracks the wait, shows a toast on success, and keeps
// anything else as `problem` so the form can show it until the next try.
export function useAction<T = undefined>() {
  const t = useT();
  const [result, setResult] = useState<ActionResult<T> | null>(null);
  const [isPending, startTransition] = useTransition();

  const run = (action: () => Promise<ActionResult<T>>, onSuccess?: (result: ActionResult<T>) => void) =>
    startTransition(async () => {
      // An action only throws when the app itself cannot be reached.
      const next = await action().catch(
        (): ActionResult<T> => ({ status: "error", message: "Could not reach the app. Check that it is still running." }),
      );
      setResult(next);
      if (next.status !== "success") return;
      toast.success(t(next.message));
      onSuccess?.(next);
    });

  return { run, isPending, problem: !isPending && result && result.status !== "success" ? result : null };
}
