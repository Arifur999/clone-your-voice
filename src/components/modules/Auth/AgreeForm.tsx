"use client";

import { useActionState } from "react";
import { agreeAction } from "@/app/(auth)/agree/_action";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { NEXT_PAGE } from "@/lib/nextPage";
import { AgreeField } from "./AgreeField";

export function AgreeForm() {
  const t = useT();
  const [error, submit, isPending] = useActionState(agreeAction, null);

  const agree = (form: FormData) => {
    form.set(NEXT_PAGE, new URLSearchParams(window.location.search).get(NEXT_PAGE) ?? "");
    submit(form);
  };

  return (
    <>
      <form action={agree} className="space-y-4">
        <AgreeField />
        {error && <Message isError>{t(error)}</Message>}
        <Button type="submit" className="w-full" disabled={isPending}>
          {t(isPending ? "Saving..." : "Agree and open the app")}
        </Button>
      </form>
      <form action="/logout" method="post" className="mt-3">
        <Button type="submit" variant="outline" className="w-full">
          {t("Sign out")}
        </Button>
      </form>
    </>
  );
}
