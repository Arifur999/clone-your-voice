"use client";

import { agreeAction } from "@/app/(auth)/agree/_action";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { useAccountForm } from "@/hooks/useAccountForm";
import { NEXT_PAGE } from "@/lib/nextPage";
import { AgreeField } from "./AgreeField";

export function AgreeForm() {
  const t = useT();
  const { formProps, isPending, problem } = useAccountForm(async (form) => {
    form.set(NEXT_PAGE, new URLSearchParams(window.location.search).get(NEXT_PAGE) ?? "");
    return agreeAction(form);
  });

  return (
    <>
      <form {...formProps} className="space-y-4">
        <AgreeField />
        {problem && <Message isError>{t(problem)}</Message>}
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
