"use client";

import { useActionState, useState } from "react";
import type { AppText } from "@/lib/i18n/text";

interface Answer {
  problem: AppText | null;
}

const NO_ANSWER: Answer = { problem: null };

// Runs a form that ends with somebody signed in, on another page. What was wrong is gone as soon as
// something in the form changes, because that may have solved it.
export function useAccountForm(send: (form: FormData) => Promise<AppText | null>) {
  // Every answer is a new one, also when it says the same.
  const [answer, submit, isPending] = useActionState(async (_: Answer, form: FormData): Promise<Answer> => ({ problem: await send(form) }), NO_ANSWER);
  const [outdated, setOutdated] = useState(NO_ANSWER);

  // Not onChange: React empties the fields after an answer, and then leaves out the event when the same
  // password is pasted again.
  return { formProps: { action: submit, onInput: () => setOutdated(answer) }, isPending, problem: answer === outdated ? null : answer.problem };
}
