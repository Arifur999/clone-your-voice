"use client";

import { Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { AutosaveNote } from "@/components/shared/AutosaveNote";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAskBeforeLeaving } from "@/hooks/useAskBeforeLeaving";
import { useAutosave } from "@/hooks/useAutosave";
import type { ActionResult } from "@/types/tts.types";

interface HeardTextProps {
  id: string;
  label: ReactNode;
  given: string;
  // Left out for a text that is not kept.
  onSave?: (text: string) => Promise<ActionResult>;
  // More buttons next to the one that copies.
  children?: ReactNode;
}

// What was said in a recording, to correct and copy.
export function HeardText({ id, label, given, onSave, children }: HeardTextProps) {
  const t = useT();
  const [text, setText] = useState(given);
  const [copied, setCopied] = useState("");
  const autosave = useAutosave(text, onSave ?? null);
  useAskBeforeLeaving(!onSave && text !== copied);

  const copyText = () =>
    navigator.clipboard.writeText(text).then(
      () => {
        setCopied(text);
        toast.success(t("Text copied"));
      },
      () => toast.error(t("The text could not be copied. Select it and copy it by hand.")),
    );

  return (
    <div className="space-y-3">
      <Field id={id} label={label}>
        <Textarea
          id={id}
          dir="auto"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="max-h-[60vh] min-h-32 text-base leading-relaxed md:text-base"
        />
      </Field>
      {!onSave && <p className="text-sm text-muted-foreground">{t("This text is not saved here. Copy it before you close the page.")}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={copyText}>
          <Copy aria-hidden="true" />
          {t("Copy text")}
        </Button>
        {children}
        {onSave && <AutosaveNote {...autosave} />}
      </div>
    </div>
  );
}
