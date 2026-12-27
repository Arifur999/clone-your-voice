"use client";

import { Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface HeardTextProps {
  id: string;
  label: string;
  given: string;
  // More buttons next to the one that copies.
  children?: ReactNode;
}

// What was said in a recording, to correct and copy.
export function HeardText({ id, label, given, children }: HeardTextProps) {
  const t = useT();
  const [text, setText] = useState(given);

  const copyText = () =>
    navigator.clipboard.writeText(text).then(
      () => toast.success(t("Text copied")),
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
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={copyText}>
          <Copy aria-hidden="true" />
          {t("Copy text")}
        </Button>
        {children}
      </div>
    </div>
  );
}
