"use client";

import { Languages } from "lucide-react";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatTime } from "@/lib/formatTime";
import { languageLabel, type LanguageCode } from "@/lib/languages";
import type { DubLine } from "@/types/tts.types";
import type { DubScript } from "./SourceStep";

interface DubLineEditorProps {
  number: number;
  line: DubLine;
  script: Pick<DubScript, "from" | "to">;
  speakerCount: number;
  onChange: (change: Partial<DubLine>) => void;
  // Only given while the translation does not belong to the original as it is now.
  onTranslate?: () => void;
  isTranslating: boolean;
}

// The fields themselves have a longer name for screen readers.
function LanguageName({ code }: { code: LanguageCode }) {
  const t = useT();
  return (
    <p className="text-sm text-muted-foreground" aria-hidden="true">
      {t(languageLabel(code))}
    </p>
  );
}

export function DubLineEditor({ number, line, script: { from, to }, speakerCount, onChange, onTranslate, isTranslating }: DubLineEditorProps) {
  const t = useT();
  const isSameLanguage = from === to;

  return (
    <li className="space-y-2 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="tabular-nums">
          {t("{start} to {end}", { start: formatTime(line.start), end: formatTime(Math.ceil(line.end)) })}
        </span>
        {/* A native select, because there can be hundreds of lines. */}
        <select
          value={line.speaker}
          onChange={(event) => onChange({ speaker: Number(event.target.value) })}
          aria-label={t("Speaker of line {number}", { number })}
          className="h-8 rounded-lg border bg-background px-2 text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {Array.from({ length: speakerCount }, (_, index) => (
            <option key={index} value={index + 1}>
              {t("Speaker {number}", { number: index + 1 })}
            </option>
          ))}
        </select>
      </div>
      {/* In the same language there is only one text, the one that is spoken. */}
      <div className={isSameLanguage ? undefined : "grid gap-3 sm:grid-cols-2"}>
        {!isSameLanguage && (
          <div className="space-y-2">
            <LanguageName code={from} />
            <Textarea
              lang={from}
              dir="auto"
              value={line.text}
              onChange={(event) => onChange({ text: event.target.value })}
              aria-label={t("Line {number} in {language}", { number, language: t(languageLabel(from)) })}
              className="min-h-16 text-base leading-relaxed md:text-base"
            />
            {onTranslate && (
              <Button type="button" variant="outline" size="sm" onClick={onTranslate} disabled={isTranslating}>
                <Languages aria-hidden="true" />
                {t(isTranslating ? "Translating..." : "Translate this line")}
              </Button>
            )}
          </div>
        )}
        <div className="space-y-2">
          {!isSameLanguage && <LanguageName code={to} />}
          <Textarea
            lang={to}
            dir="auto"
            value={line.translation}
            onChange={(event) => onChange({ translation: event.target.value })}
            aria-label={t("Line {number} in {language}", { number, language: t(languageLabel(to)) })}
            placeholder={t("Write this in {language}", { language: t(languageLabel(to)) })}
            className="min-h-16 text-base leading-relaxed md:text-base"
          />
        </div>
      </div>
    </li>
  );
}
