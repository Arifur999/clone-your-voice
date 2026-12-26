"use client";

import { useT } from "@/components/shared/Language";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { LANGUAGES, type LanguageCode } from "@/lib/languages";

interface LanguageSelectProps {
  id?: string;
  label?: string;
  value: LanguageCode;
  onChange: (language: LanguageCode) => void;
}

export function LanguageSelect({ id = "language", label, value, onChange }: LanguageSelectProps) {
  const t = useT();
  const options = LANGUAGES.map((language) => ({ value: language.code, label: t(language.label) }));

  return <OptionSelect id={id} label={label ?? t("Language")} value={value} options={options} onChange={(code) => onChange(code as LanguageCode)} />;
}
