"use client";

import { useActionState } from "react";
import { acceptInviteAction } from "@/app/(auth)/invite/[token]/_action";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AgreeField } from "./AgreeField";
import { NewPasswordFields } from "./NewPasswordFields";

export function InviteForm({ token, name }: { token: string; name: string }) {
  const t = useT();
  const [error, submit, isPending] = useActionState(acceptInviteAction, null);

  return (
    <form action={submit} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <Field id="name" label={t("Name")}>
        <Input id="name" value={name} autoComplete="username" readOnly />
      </Field>
      <NewPasswordFields />
      <AgreeField />
      {error && <Message isError>{t(error)}</Message>}
      <Button type="submit" className="w-full" disabled={isPending}>
        {t(isPending ? "Saving..." : "Save and open the app")}
      </Button>
    </form>
  );
}
