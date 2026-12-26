"use client";

import { useState } from "react";
import { removeUserAction, renewInviteAction } from "@/app/_actions/user.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/useAction";
import type { AppText } from "@/lib/i18n/text";
import type { UserSummary } from "@/types/user.types";
import { InviteLink } from "./InviteLink";

const STATUS_TEXT: Record<UserSummary["status"], AppText> = {
  active: "Has a password",
  invited: "Has not opened the invite link yet",
  expired: "The invite link is too old. Make a new one.",
};

export function UserCard({ user }: { user: UserSummary }) {
  const t = useT();
  const [token, setToken] = useState<string | null>(null);
  const { run, isPending, problem } = useAction<string>();

  return (
    <li className="space-y-4 rounded-lg border p-4">
      <div className="flex items-center gap-2">
        <div className="mr-auto min-w-0">
          <p className="truncate font-medium">{user.name}</p>
          <p className="text-sm text-muted-foreground">{t(STATUS_TEXT[user.status])}</p>
        </div>
        <Button
          variant="outline"
          disabled={isPending}
          onClick={() =>
            run(
              () => renewInviteAction(user.id),
              ({ data }) => setToken(data ?? null),
            )
          }
        >
          {t(user.status === "active" ? "Reset password" : "New link")}
        </Button>
        <DeleteButton
          label={t("Delete user")}
          title={t("Delete {name}?", { name: user.name })}
          consequence={t("Their API keys and all audio and video they made in this app are deleted for good. Voices they cloned stay in their own accounts at the voice APIs.")}
          action={() => removeUserAction(user.id)}
        />
      </div>
      {problem && <Message isError>{t(problem.message)}</Message>}
      {token && <InviteLink id={`link-${user.id}`} token={token} />}
    </li>
  );
}
