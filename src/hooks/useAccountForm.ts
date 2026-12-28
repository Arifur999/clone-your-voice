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

  return { formProps: { action: submit, onChange: () => setOutdated(answer) }, isPending, problem: answer === outdated ? null : answer.problem };
}
