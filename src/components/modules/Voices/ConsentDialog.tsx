"use client";

import { AudioSourceInput } from "@/components/shared/AudioSourceInput";
import { FilePlayer } from "@/components/shared/FilePlayer";
import { useT } from "@/components/shared/Language";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { LanguageCode } from "@/lib/languages";
import { ReadAloud } from "./ReadAloud";

const MAX_CONSENT_SECONDS = 30;

interface ConsentDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  apiName: string;
  sentence: string;
  language: LanguageCode;
  file: File | null;
  onFile: (file: File) => void;
  onConfirm: () => void;
}

// Only for an API that wants to hear the speaker agree before it clones their voice.
export function ConsentDialog({ isOpen, onOpenChange, apiName, sentence, language, file, onFile, onConfirm }: ConsentDialogProps) {
  const t = useT();

  return (
    <AlertDialog open={isOpen} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-h-[90dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>{t("{api} needs one more recording", { api: apiName })}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("The person in the sample has to read this sentence aloud, word for word. It is {api}'s own rule, so that nobody copies someone else's voice.", {
              api: apiName,
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="min-w-0 space-y-4">
          <ReadAloud text={sentence} language={language} />
          <AudioSourceInput label={t("Consent recording")} maxSeconds={MAX_CONSENT_SECONDS} onSelect={onFile} />
          {file && <FilePlayer file={file} label={t("Your consent recording")} />}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
          <AlertDialogAction disabled={!file} onClick={onConfirm}>
            {t("Clone voice")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
