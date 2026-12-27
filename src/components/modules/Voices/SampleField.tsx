"use client";

import { useState } from "react";
import { AudioSourceInput } from "@/components/shared/AudioSourceInput";
import { FilePlayer } from "@/components/shared/FilePlayer";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { prepareClip, type PreparedClip } from "@/lib/audio/prepareClip";
import type { AppText } from "@/lib/i18n/text";
import { CLIP_SECONDS } from "@/lib/limits";
import { ReadAloud } from "./ReadAloud";

// About 40 seconds aloud, with a question and an exclamation so the clone learns both.
const READING_SCRIPT =
  "আজ সকালে ঘুম থেকে উঠে দেখি আকাশটা বেশ মেঘলা। ভাবলাম, এক কাপ গরম চা হাতে বারান্দায় একটু বসি। রাস্তায় তখন মানুষের ভিড় বাড়ছে, কেউ অফিসে যাচ্ছে, কেউ বাজারে। পাশের বাসার ছোট ছেলেটা জিজ্ঞেস করল, আজ কি বৃষ্টি হবে? আমি হেসে বললাম, হতেও পারে! ছাতাটা সঙ্গে রেখো। দিনের শুরুটা এমন শান্ত হলে মনটাও ভালো থাকে, কাজেও মন বসে। তারপর ল্যাপটপ খুলে নতুন একটা প্রজেক্ট শুরু করলাম।";

function ClipPreview({ clip }: { clip: PreparedClip }) {
  const t = useT();
  const count = Math.round(clip.seconds);

  return (
    <div className="space-y-2">
      <FilePlayer file={clip.file} label={t("Your sample")} />
      <p className="text-sm text-muted-foreground tabular-nums">
        {clip.wasTrimmed
          ? t("{count} seconds, cut to the first {minutes} minutes", { count, minutes: CLIP_SECONDS.max / 60 })
          : count === 1
            ? t("1 second")
            : t("{count} seconds", { count })}
      </p>
      {clip.isTooShort && <Message isError>{t("This is too short. A clone needs at least {seconds} seconds of speech.", { seconds: CLIP_SECONDS.min })}</Message>}
      {clip.warnings.map((warning) => (
        <Message key={t(warning)}>{t(warning)}</Message>
      ))}
    </div>
  );
}

interface SampleFieldProps {
  clip: PreparedClip | null;
  onChange: (clip: PreparedClip | null) => void;
}

export function SampleField({ clip, onChange }: SampleFieldProps) {
  const t = useT();
  const [error, setError] = useState<AppText | null>(null);

  const handleAudio = async (audio: File) => {
    setError(null);
    try {
      onChange(await prepareClip(audio));
    } catch {
      onChange(null);
      setError("This file has no sound the browser can read. Try an MP3, WAV or M4A.");
    }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <p className="text-sm font-medium">{t("Voice sample")}</p>
        <p className="text-sm text-muted-foreground">
          {t("One person speaking in a quiet room. 30 to 60 seconds is enough, but it may be longer, up to {minutes} minutes. Your text is spoken in the same voice and tone.", {
            minutes: CLIP_SECONDS.max / 60,
          })}
        </p>
      </div>
      <AudioSourceInput label={t("Voice sample")} maxSeconds={CLIP_SECONDS.max} onSelect={handleAudio} />
      {error && <Message isError>{t(error)}</Message>}
      {clip && <ClipPreview clip={clip} />}
      <details className="space-y-3">
        <summary className="cursor-pointer text-sm text-muted-foreground hover:text-foreground">
          {t("Something to read aloud when you record")}
        </summary>
        <ReadAloud text={READING_SCRIPT} language="bn" />
      </details>
    </div>
  );
}
