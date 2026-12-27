"use client";

import { useState } from "react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useT } from "@/components/shared/Language";
import { VoiceSample } from "@/components/shared/VoiceSample";
import { groupVoices } from "@/lib/tts/groupVoices";
import type { Voice } from "@/types/tts.types";

interface VoiceSelectProps {
  id?: string;
  label?: string;
  voices: Voice[];
  value: string;
  onChange: (voiceId: string) => void;
}

// Choosing a voice also plays a short sample of it.
export function VoiceSelect({ id, label, voices, value, onChange }: VoiceSelectProps) {
  const t = useT();
  const [playedId, setPlayedId] = useState("");
  const chosen = voices.find((voice) => voice.id === value);
  const sampleUrl = chosen?.previewUrl;
  const groups = groupVoices(voices.filter((voice) => voice.isReady));

  const handleChange = (voiceId: string) => {
    setPlayedId(voiceId);
    onChange(voiceId);
  };

  return (
    <div className="flex gap-2">
      <Select value={value} onValueChange={handleChange} disabled={groups.length === 0}>
        <SelectTrigger id={id} aria-label={label} className="min-w-0 flex-1">
          <SelectValue placeholder={t("No voices yet")}>{chosen?.name}</SelectValue>
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-80">
          {groups.map((group) => (
            <SelectGroup key={group.label}>
              <SelectLabel>{t(group.label)}</SelectLabel>
              {group.voices.map((voice) => (
                <SelectItem key={voice.id} value={voice.id}>
                  {voice.name}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      {sampleUrl && <VoiceSample key={value} url={sampleUrl} isAutomatic={value === playedId} />}
    </div>
  );
}
