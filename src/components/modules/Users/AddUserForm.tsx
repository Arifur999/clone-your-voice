"use client";

import { useState, type FormEvent } from "react";
import { addUserAction } from "@/app/_actions/user.actions";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/useAction";
import { InviteLink } from "./InviteLink";

export function AddUserForm() {
  const t = useT();
  const [token, setToken] = useState<string | null>(null);
  const { run, isPending, problem } = useAction<string>();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setToken(null);
    run(
      () => addUserAction(String(new FormData(form).get("name"))),
      ({ data }) => {
        form.reset();
        setToken(data ?? null);
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Field id="name" label={t("Name")} hint={t("The user signs in with this name.")}>
        <Input id="name" name="name" maxLength={60} autoComplete="off" />
      </Field>
      {problem && <Message isError>{t(problem.message)}</Message>}
      <SubmitButton label={t("Add user")} pendingLabel={t("Adding...")} isPending={isPending} />
      {token && <InviteLink id="new-link" token={token} />}
    </form>
  );
}
