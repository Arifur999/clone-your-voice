"use client";

import { acceptInviteAction } from "@/app/(auth)/invite/[token]/_action";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAccountForm } from "@/hooks/useAccountForm";
import { AgreeField } from "./AgreeField";
import { NewPasswordFields } from "./NewPasswordFields";

export function InviteForm({ token, name }: { token: string; name: string }) {
  const t = useT();
  const { formProps, isPending, problem } = useAccountForm(acceptInviteAction);

  return (
    <form {...formProps} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field id="name" label={t("Name")}>
        <Input id="name" value={name} autoComplete="username" readOnly />
      </Field>
      <NewPasswordFields />
      <AgreeField />
      {problem && <Message isError>{t(problem)}</Message>}
      <Button type="submit" className="w-full" disabled={isPending}>
        {t(isPending ? "Saving..." : "Save and open the app")}
      </Button>
    </form>
  );
}
