"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/components/shared/Language";
import type { ActionResult } from "@/types/tts.types";

interface Given<T> {
  about: string;
  answer: ActionResult<T>;
  // What was filled in when the answer was shown first. Null until then.
  filledIn: readonly unknown[] | null;
}

const isSame = (one: readonly unknown[], other: readonly unknown[]) => one.every((value, index) => Object.is(value, other[index]));

// Runs a Server Action from a form: tracks the wait, shows a toast on success, and keeps
// anything else as `problem` so the form can show it.
// `about` is what the form is set to, such as an API and a model. A problem of one says nothing
// about another. `filledIn` is the rest of the form: a problem is gone as soon as it changes,
// because that may have solved it.
export function useAction<T = undefined>(about = "", filledIn: readonly unknown[] = []) {
  const t = useT();
  const [given, setGiven] = useState<Given<T> | null>(null);
  // Not useTransition: React shows another page only when every transition is done, so the menu
  // would do nothing until a long job is ready.
  const [isPending, setIsPending] = useState(false);
  if (given && !given.filledIn) setGiven({ ...given, filledIn });

  // The text and the files of the form are gone after a reload.
  useEffect(() => {
    if (!isPending) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [isPending]);

  const run = async (action: () => Promise<ActionResult<T>>, onSuccess?: (result: ActionResult<T>) => void, onPartial?: (result: ActionResult<T>) => void) => {
    setIsPending(true);
    // An action only throws when the app itself cannot be reached.
    const answer = await action().catch(
      (): ActionResult<T> => ({ status: "error", message: "Could not reach the app. Check that it is still running." }),
    );
    setIsPending(false);
    setGiven({ about, answer, filledIn: null });
    if (answer.status === "partial") onPartial?.(answer);
    if (answer.status !== "success") return;
    toast.success(t(answer.message));
    onSuccess?.(answer);
  };

  const isShown = !isPending && given !== null && given.about === about && isSame(given.filledIn ?? filledIn, filledIn) && given.answer.status !== "success";
  return { run, isPending, problem: isShown ? given.answer : null };
}
