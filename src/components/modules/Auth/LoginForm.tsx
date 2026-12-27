"use client";

import { useActionState, useState } from "react";
import { loginAction } from "@/app/(auth)/login/_action";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NEXT_PAGE } from "@/lib/nextPage";

export function LoginForm() {
  const t = useT();
  const [error, submit, isPending] = useActionState(loginAction, null);
  // React empties the form after every try, and only the password has to be typed again.
  const [name, setName] = useState("");

  const signIn = (form: FormData) => {
    form.set(NEXT_PAGE, new URLSearchParams(window.location.search).get(NEXT_PAGE) ?? "");
    submit(form);
  };

  return (
    <form action={signIn} className="space-y-4">
      <Field id="name" label={t("Name")}>
        <Input id="name" name="name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="username" autoCapitalize="none" maxLength={60} required autoFocus />
      </Field>
      <Field id="password" label={t("Password")}>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      {error && <Message isError>{t(error)}</Message>}
      <Button type="submit" className="w-full" disabled={isPending}>
        {t(isPending ? "Signing in..." : "Sign in")}
      </Button>
    </form>
  );
}
