"use client";

import { Field } from "@/components/shared/Field";
import { Textarea } from "@/components/ui/textarea";
import { MAX_TEXT_LENGTH, PIECE_LENGTH } from "@/lib/limits";

interface SpokenTextFieldProps {
  value: string;
  onChange: (text: string) => void;
}

export function SpokenTextField({ value, onChange }: SpokenTextFieldProps) {
  const length = value.trim().length;

  return (
    <Field
      id="text"
      label="Text"
      hint={
        <>
          {length.toLocaleString("en")} / {MAX_TEXT_LENGTH.toLocaleString("en")} characters.
          {length > PIECE_LENGTH && " Long text is made in parts and joined, so it can take a few minutes."}
        </>
      }
    >
      <Textarea
        id="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={MAX_TEXT_LENGTH}
        placeholder="এখানে বাংলা বা English লিখুন..."
        className="max-h-[60vh] min-h-44 text-base leading-relaxed md:text-base"
      />
    </Field>
  );
}
