"use client";

import { Mic, Square, Upload } from "lucide-react";
import { useRef, type ChangeEvent } from "react";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { useRecorder } from "@/hooks/useRecorder";
import { formatTime } from "@/lib/formatTime";

interface AudioSourceInputProps {
  label: string;
  maxSeconds: number;
  onSelect: (audio: File) => void;
  accept?: string;
}

export function AudioSourceInput({ label, maxSeconds, onSelect, accept = "audio/*,video/mp4,video/webm" }: AudioSourceInputProps) {
  const t = useT();
  const fileRef = useRef<HTMLInputElement>(null);
  const recorder = useRecorder({ maxSeconds, onDone: onSelect });

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onSelect(file);
    // Lets the same file be picked again.
    event.target.value = "";
  };

  return (
    <div role="group" aria-label={label} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {recorder.isRecording ? (
          <>
            <Button type="button" variant="destructive" onClick={recorder.stop}>
              <Square aria-hidden="true" />
              {t("Stop recording")}
            </Button>
            <span className="text-sm text-muted-foreground tabular-nums" role="timer">
              {formatTime(recorder.seconds)} / {formatTime(maxSeconds)}
            </span>
          </>
        ) : (
          <>
            <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload aria-hidden="true" />
              {t("Upload a file")}
            </Button>
            <Button type="button" variant="outline" onClick={recorder.start}>
              <Mic aria-hidden="true" />
              {t("Record now")}
            </Button>
          </>
        )}
        <input ref={fileRef} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-label={t("Upload a file")} onChange={handleFile} />
      </div>
      {recorder.error && <Message isError>{t(recorder.error)}</Message>}
    </div>
  );
}
