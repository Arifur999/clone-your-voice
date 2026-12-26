"use client";

import { useEffect, useRef, useState } from "react";
import type { AppText } from "@/lib/i18n/text";

// Phone-call clean-up changes how a voice sounds, which a clone would copy.
const RAW_MIC: MediaTrackConstraints = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };

export function useRecorder({ maxSeconds, onDone }: { maxSeconds: number; onDone: (recording: File) => void }) {
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<AppText | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);

  // Leaving the page turns the mic off and drops the unfinished recording.
  useEffect(
    () => () => {
      const recorder = recorderRef.current;
      if (!recorder) return;
      recorder.onstop = null;
      recorder.stream.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  useEffect(() => {
    if (!isRecording) return;
    const startedAt = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(elapsed);
      if (elapsed >= maxSeconds) recorderRef.current?.stop();
    }, 250);
    return () => clearInterval(timer);
  }, [isRecording, maxSeconds]);

  const start = async () => {
    setError(null);
    // Browsers only offer the mic on localhost and https pages.
    if (!navigator.mediaDevices) {
      setError("Recording only works on localhost or https. Upload a file instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: RAW_MIC });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => chunks.push(event.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        setIsRecording(false);
        const extension = recorder.mimeType.includes("mp4") ? "m4a" : "webm";
        onDone(new File(chunks, `recording.${extension}`, { type: recorder.mimeType }));
      };
      recorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      setIsRecording(true);
    } catch {
      setError("The microphone could not be used. Allow it in the browser, then try again.");
    }
  };

  const stop = () => recorderRef.current?.stop();

  return { isRecording, seconds, error, start, stop };
}
