"use client";

import { useState } from "react";
import { loginAction } from "@/app/(auth)/login/_action";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccountForm } from "@/hooks/useAccountForm";
import { NEXT_PAGE } from "@/lib/nextPage";

export function LoginForm() {
  const t = useT();
  const { formProps, isPending, problem } = useAccountForm(async (form) => {
    form.set(NEXT_PAGE, new URLSearchParams(window.location.search).get(NEXT_PAGE) ?? "");
    return loginAction(form);
  });
  // React empties the form after every try, and only the password has to be typed again.
  const [name, setName] = useState("");

  return (
    <form {...formProps} className="space-y-4">
      <Field id="name" label={t("Name")}>
        <Input id="name" name="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="username" autoCapitalize="none" maxLength={60} required autoFocus />
      </Field>
      <Field id="password" label={t("Password")}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      {problem && <Message isError>{t(problem)}</Message>}
      <Button type="submit" className="w-full" disabled={isPending}>
        {t(isPending ? "Signing in..." : "Sign in")}
      </Button>
    </form>
  );
}
