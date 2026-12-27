"use client";

import { Play, RotateCcw, Square, X } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { AppText } from "@/lib/i18n/text";
import type { WantedPart } from "@/lib/tts/version";
import { cn } from "@/lib/utils";

interface PartRowProps {
  number: number;
  part: WantedPart;
  isKept: boolean;
  isPlaying: boolean;
  // Undefined for a part that is not in the audio.
  onPlay?: () => void;
  onChange: (change: Partial<WantedPart>) => void;
  // Undefined for the last one that is left.
  onRemove?: () => void;
  // Who speaks it, in a dialogue.
  children?: ReactNode;
}

export function PartRow({ number, part, isKept, isPlaying, onPlay, onChange, onRemove, children }: PartRowProps) {
  const t = useT();
  const state: AppText = isKept ? "Stays as it is" : part.old === null ? "Not made yet" : "Will be spoken again";

  return (
    <li className={cn("space-y-3 rounded-lg border p-3", !isKept && "border-primary")}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-sm">
          <span className="font-medium">{t("Part {number}", { number })}</span>
          <span className={isKept ? "text-muted-foreground" : "text-primary"}>{` · ${t(state)}`}</span>
        </p>
        {onPlay && (
          <Button type="button" variant="outline" size="sm" onClick={onPlay}>
            {isPlaying ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}
            {t(isPlaying ? "Stop" : "Listen")}
          </Button>
        )}
        {(isKept || part.isAgain) && (
          <Button type="button" variant={part.isAgain ? "secondary" : "outline"} size="sm" aria-pressed={part.isAgain} onClick={() => onChange({ isAgain: !part.isAgain })}>
            <RotateCcw aria-hidden="true" />
            {t("Speak again")}
          </Button>
        )}
        <Button type="button" variant="ghost" size="icon-sm" disabled={!onRemove} onClick={onRemove} aria-label={t("Remove part {number}", { number })} title={t("Remove part {number}", { number })}>
          <X aria-hidden="true" />
        </Button>
      </div>
      {children}
      <Textarea
        value={part.text}
        onChange={(event) => onChange({ text: event.target.value })}
        aria-label={t("Text of part {number}", { number })}
        className="min-h-16 text-base leading-relaxed md:text-base"
      />
    </li>
  );
}
