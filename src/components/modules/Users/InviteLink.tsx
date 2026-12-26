"use client";

import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Only shown right after an action, so `window` always exists here.
export function InviteLink({ id, token }: { id: string; token: string }) {
  const t = useT();
  const url = `${window.location.origin}/invite/${token}`;
  const isOnlyForThisComputer = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

  const copy = async () => {
    // Browsers only allow copying on localhost and https pages.
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t("Link copied"));
    } catch {
      toast.error(t("The browser did not allow copying. Select the link and copy it yourself."));
    }
  };

  return (
    <div className="space-y-3">
      <Field id={id} label={t("Invite link")} hint={t("Send it only to this person. It works once, for 7 days, and is not shown again.")}>
        <div className="flex gap-2">
          <Input id={id} value={url} readOnly onFocus={(event) => event.target.select()} />
          <Button type="button" variant="outline" onClick={copy}>
            <Copy aria-hidden="true" />
            {t("Copy")}
          </Button>
        </div>
      </Field>
      {isOnlyForThisComputer && (
        <Message>
          {t("This link starts with {address}, so it only opens on this computer. For someone else, open the app at the address they will use and make the link there.", {
            address: window.location.hostname,
          })}
        </Message>
      )}
    </div>
  );
}
