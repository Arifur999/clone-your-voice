"use client";

import { OptionSelect } from "@/components/shared/OptionSelect";
import { LANGUAGES, type LanguageCode } from "@/lib/languages";

const OPTIONS = LANGUAGES.map(({ code, label }) => ({ value: code, label }));

interface LanguageSelectProps {
  id?: string;
  label?: string;
  value: LanguageCode;
  onChange: (language: LanguageCode) => void;
}

export function LanguageSelect({ id = "language", label = "Language", value, onChange }: LanguageSelectProps) {
  return <OptionSelect id={id} label={label} value={value} options={OPTIONS} onChange={(code) => onChange(code as LanguageCode)} />;
}
