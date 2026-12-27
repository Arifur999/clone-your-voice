"use client";

import { LoaderCircle } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { AlertDialog, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useQuickAction } from "@/hooks/useQuickAction";
import type { ModelTerms } from "@/lib/local/studio";
import type { ActionResult } from "@/types/tts.types";
import { TermsDialog } from "./TermsDialog";

interface StartButtonProps extends Pick<ComponentProps<typeof Button>, "variant" | "aria-label" | "children"> {
  name: string;
  icon?: ReactNode;
  // Left out when there is nothing to agree to, or somebody already did.
  terms?: ModelTerms;
  action: (agreedTo?: string) => Promise<ActionResult>;
}

// Does something with a model. If it has terms, they are shown first, and agreeing to them goes on
// with what was asked for.
export function StartButton({ name, icon, terms, action, children, ...props }: StartButtonProps) {
  const { run, isPending } = useQuickAction();
  const content = (
    <>
      {isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : icon}
      {children}
    </>
  );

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
      <TermsDialog name={name} terms={terms} onAgree={() => run(() => action(terms.fingerprint))} />
    </AlertDialog>
  );
}
