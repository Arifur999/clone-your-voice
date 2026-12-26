"use client";

import { useT } from "@/components/shared/Language";
import { Textarea } from "@/components/ui/textarea";
import { formatTime } from "@/lib/formatTime";
import { languageLabel } from "@/lib/languages";
import type { DubLine } from "@/types/tts.types";
import type { DubScript } from "./SourceStep";

interface DubLineEditorProps {
  number: number;
  line: DubLine;
  script: Pick<DubScript, "from" | "to">;
  maxLength: number;
  speakerCount: number;
  onChange: (change: Partial<DubLine>) => void;
}

export function DubLineEditor({ number, line, script: { from, to }, maxLength, speakerCount, onChange }: DubLineEditorProps) {
  const t = useT();
  return (
    <li className="space-y-2 rounded-lg border p-3">
      <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
        <span className="tabular-nums">
          {t("{start} to {end}", { start: formatTime(line.start), end: formatTime(line.end) })}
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
      <div className="grid gap-3 sm:grid-cols-2">
        <p lang={from} dir="auto" className="leading-relaxed break-words">
          {line.text}
        </p>
        <Textarea
          lang={to}
          dir="auto"
          value={line.translation}
          onChange={(event) => onChange({ translation: event.target.value })}
          maxLength={maxLength}
          aria-label={t("Line {number} in {language}", { number, language: t(languageLabel(to)) })}
          placeholder={t("Write this in {language}", { language: t(languageLabel(to)) })}
          className="min-h-16 text-base leading-relaxed md:text-base"
        />
      </div>
    </li>
  );
}
