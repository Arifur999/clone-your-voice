"use client";

import { ExternalLink } from "lucide-react";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { AppText } from "@/lib/i18n/text";
import type { ModelTerms } from "@/lib/local/studio";

const MEANINGS: Record<ModelTerms["kind"], AppText> = {
  noncommercial: "This model is free, but you may not earn money with it. So no ads, no paid work and no videos that earn, such as on YouTube.",
  conditions: "This model is free, but its licence has rules about what you may use it for. Read them before you agree.",
  unknown: "It is not clear what this model's licence allows. Read the terms on the model's page before you agree.",
};

interface TermsDialogProps {
  name: string;
  terms: ModelTerms;
  // Something else to know before it.
  warning?: AppText;
  onAgree: () => void;
}

// What a model's makers ask for, in short and as a link to all of it.
export function TermsDialog({ name, terms: { kind, license, maker, url }, warning, onAgree }: TermsDialogProps) {
  const t = useT();

  return (
    <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
      <AlertDialogHeader>
        <AlertDialogTitle>{t("Terms of {name}", { name })}</AlertDialogTitle>
        <AlertDialogDescription>{t(MEANINGS[kind])}</AlertDialogDescription>
      </AlertDialogHeader>
      <div className="min-w-0 space-y-4 text-sm">
        {warning && <Message>{t(warning)}</Message>}
        <dl className="space-y-3">
          <div>
            <dt className="text-muted-foreground">{t("Licence")}</dt>
            <dd className="break-words">{license}</dd>
          </div>
          {maker && (
            <div>
              <dt className="text-muted-foreground">{t("Made by")}</dt>
              <dd className="break-words">{maker}</dd>
            </div>
          )}
        </dl>
        {url && (
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-primary underline underline-offset-4">
            {t("Open the model’s page with its terms (in English)")}
            <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
          </a>
        )}
        <p>{t("With “I agree” you promise to follow these terms. VoiceStudio on your computer remembers it, so you are asked only once.")}</p>
      </div>
      <AlertDialogFooter>
        <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
        <AlertDialogAction onClick={onAgree}>{t("I agree")}</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
