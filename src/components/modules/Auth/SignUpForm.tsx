"use client";

import { useState } from "react";
import { signUpAction } from "@/app/(auth)/signup/_action";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccountForm } from "@/hooks/useAccountForm";
import { MAX_NAME_LENGTH } from "@/lib/userName";
import { AgreeField } from "./AgreeField";
import { NewPasswordFields } from "./NewPasswordFields";

export function SignUpForm() {
  const t = useT();
  const { formProps, isPending, problem } = useAccountForm(signUpAction);
  // React empties a form after its action, and the name should survive a wrong password.
  const [name, setName] = useState("");

  return (
    <form {...formProps} className="space-y-4">
      <Field id="name" label={t("Name")} hint={t("You sign in with this name.")}>
        <Input
          id="name"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          maxLength={MAX_NAME_LENGTH}
          required
          autoFocus
        />
      </Field>
      <NewPasswordFields />
      <p className="text-sm text-muted-foreground">{t("Keep the password safe. Only the owner of this app can give you a new one.")}</p>
      <AgreeField />
      {problem && <Message isError>{t(problem)}</Message>}
      <Button type="submit" className="w-full" disabled={isPending}>
        {t(isPending ? "Creating..." : "Create account")}
      </Button>
    </form>
  );
}
