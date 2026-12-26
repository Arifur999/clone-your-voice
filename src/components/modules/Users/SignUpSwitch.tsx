"use client";

import { setSignUpOpenAction } from "@/app/_actions/user.actions";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Switch } from "@/components/ui/switch";
import { useAction } from "@/hooks/useAction";

export function SignUpSwitch({ isOpen }: { isOpen: boolean }) {
  const t = useT();
  const { run, isPending, problem } = useAction();

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex items-start gap-4">
        <div className="mr-auto">
          <label htmlFor="sign-up" className="font-medium">
            {t("Anyone can create an account")}
          </label>
          <p id="sign-up-hint" className="text-sm text-muted-foreground">
            {t(isOpen ? "The sign-in page has a link for it." : "Nobody can join unless you add them below.")}
          </p>
        </div>
        <Switch
          id="sign-up"
          aria-describedby="sign-up-hint"
          className="mt-1"
          checked={isOpen}
          disabled={isPending}
          onCheckedChange={(next) => run(() => setSignUpOpenAction(next))}
        />
      </div>
      {problem && <Message isError>{t(problem.message)}</Message>}
    </div>
  );
}
