"use client";

import { LoaderCircle } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { useT } from "@/components/shared/Language";
import { AlertDialog, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useQuickAction } from "@/hooks/useQuickAction";
import type { AppText } from "@/lib/i18n/text";
import type { ModelTerms } from "@/lib/local/studio";
import type { ActionResult } from "@/types/tts.types";
import { TermsDialog } from "./TermsDialog";

interface StartButtonProps extends Pick<ComponentProps<typeof Button>, "variant" | "aria-label" | "children"> {
  name: string;
  icon?: ReactNode;
  // Left out when there is nothing to agree to, or somebody already did.
  terms?: ModelTerms;
  // Said first, so nobody downloads for nothing.
  warning?: AppText;
  action: (agreedTo?: string) => Promise<ActionResult>;
}

// Does something with a model. If it has terms, they are shown first, and agreeing to them goes on
// with what was asked for.
export function StartButton({ name, icon, terms, warning, action, children, ...props }: StartButtonProps) {
  const t = useT();
  const { run, isPending } = useQuickAction();
  const content = (
    <>
      {isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : icon}
      {children}
    </>
  );

  if (!terms && warning) {
    return (
      <ConfirmDialog title={t("Download {name}?", { name })} consequence={t(warning)} label={t("Download anyway")} onConfirm={() => run(() => action())}>
        <Button type="button" disabled={isPending} {...props}>
          {content}
        </Button>
      </ConfirmDialog>
    );
  }
  if (!terms) {
    return (
      <Button type="button" disabled={isPending} onClick={() => run(() => action())} {...props}>
        {content}
      </Button>
    );
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button type="button" disabled={isPending} {...props}>
          {content}
        </Button>
      </AlertDialogTrigger>
      <TermsDialog name={name} terms={terms} warning={warning} onAgree={() => run(() => action(terms.fingerprint))} />
    </AlertDialog>
  );
}
