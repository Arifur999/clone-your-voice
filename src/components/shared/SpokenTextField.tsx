"use client";

import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Textarea } from "@/components/ui/textarea";
import { MAX_TEXT_LENGTH, PIECE_LENGTH } from "@/lib/limits";

interface SpokenTextFieldProps {
  value: string;
  onChange: (text: string) => void;
}

export function SpokenTextField({ value, onChange }: SpokenTextFieldProps) {
  const t = useT();
  const length = value.trim().length;
  const isTooLong = length > MAX_TEXT_LENGTH;

  return (
    <Field
      id="text"
      label={t("Text")}
      hint={
        <>
          <span className={isTooLong ? "text-destructive" : undefined}>{t("{length} / {maximum} characters.", { length, maximum: MAX_TEXT_LENGTH })}</span>
          {isTooLong && ` ${t("This is too long for one audio. Make it in two or more.")}`}
          {!isTooLong && length > PIECE_LENGTH && ` ${t("Long text is made in parts and joined, so it can take a few minutes.")}`}
        </>
      }
    >
      <Textarea
        id="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={isTooLong}
        placeholder={t("Write Bangla or English here...")}
        className="max-h-[60vh] min-h-44 text-base leading-relaxed md:text-base"
      />
    </Field>
  );
}
