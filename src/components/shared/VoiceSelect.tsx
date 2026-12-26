"use client";

import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useT } from "@/components/shared/Language";
import type { Voice } from "@/types/tts.types";

interface VoiceSelectProps {
  id?: string;
  label?: string;
  voices: Voice[];
  value: string;
  onChange: (voiceId: string) => void;
}

const GROUPS = [
  { label: "My voices", isMine: true },
  { label: "Library", isMine: false },
] as const;

export function VoiceSelect({ id, label, voices, value, onChange }: VoiceSelectProps) {
  const t = useT();
  const ready = voices.filter((voice) => voice.isReady);

  return (
    <Select value={value} onValueChange={onChange} disabled={ready.length === 0}>
      <SelectTrigger id={id} aria-label={label} className="w-full min-w-0">
        <SelectValue placeholder={t("No voices yet")} />
      </SelectTrigger>
      <SelectContent position="popper" className="max-h-80">
        {GROUPS.map((group) => {
          const items = ready.filter((voice) => voice.isMine === group.isMine);
          if (items.length === 0) return null;
          return (
            <SelectGroup key={group.label}>
              <SelectLabel>{t(group.label)}</SelectLabel>
              {items.map((voice) => (
                <SelectItem key={voice.id} value={voice.id}>
                  {voice.name}
                </SelectItem>
              ))}
            </SelectGroup>
          );
        })}
      </SelectContent>
    </Select>
  );
}
