"use client";

import { Mic, Monitor, Square, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { ComputerFiles } from "@/components/shared/ComputerFiles";
import { useT } from "@/components/shared/Language";
import { useLinkedComputer } from "@/components/shared/LinkedComputer";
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
  const computer = useLinkedComputer();
  const [isBrowsing, setIsBrowsing] = useState(false);
  const recorder = useRecorder({ maxSeconds, onDone: onSelect });

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onSelect(file);
    // Lets the same file be picked again.
    event.target.value = "";
  };

  const handleComputerFile = (file: File) => {
    setIsBrowsing(false);
    onSelect(file);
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
            {computer && (
              <Button type="button" variant="outline" aria-expanded={isBrowsing} onClick={() => setIsBrowsing(!isBrowsing)}>
                <Monitor aria-hidden="true" />
                {t("From my computer")}
              </Button>
            )}
          </>
        )}
        <input ref={fileRef} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-label={t("Upload a file")} onChange={handleFile} />
      </div>
      {computer && isBrowsing && !recorder.isRecording && (
        <div className="rounded-lg border p-3">
          <ComputerFiles computer={computer} onSelect={handleComputerFile} />
        </div>
      )}
      {recorder.error && <Message isError>{t(recorder.error)}</Message>}
    </div>
  );
}
