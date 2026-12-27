"use client";

import { ChevronDown } from "lucide-react";
import { useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";

const QUESTIONS: { question: AppText; answer: AppText }[] = [
  {
    question: "Is it really free?",
    answer: "Yes. Nothing is sold here, and the free models run on your own computer. If you use a voice API, you pay that company and not this app.",
  },
  { question: "Whose voice may I clone?", answer: "Only clone your own voice, or the voice of somebody who has clearly allowed it." },
  {
    question: "Who can reach my computer?",
    answer: "Only you, with your account. You choose the folders yourself, and their recordings can be opened but not changed or deleted. Everything goes through this website, so the person who runs it could technically do the same.",
  },
  {
    question: "What if my computer is off?",
    answer: "Then the work waits, and is done when the computer is on with the app open. Only a recording for a dub is deleted after one day. With a voice API you do not need the computer.",
  },
  {
    question: "Do my texts and recordings stay on my computer?",
    answer: "The voice is made on your computer, but the text and the audio pass through this website, and the audio is saved in your account until you delete it. The terms list everything that is saved.",
  },
];

export function Questions() {
  const t = useT();

  return (
    <div className="divide-y border-y">
      {QUESTIONS.map(({ question, answer }) => (
        <details key={t(question)} className="group">
          <summary className="flex cursor-pointer list-none items-center gap-3 rounded-lg py-4 font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
            <span className="mr-auto">{t(question)}</span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className="pb-4">{t(answer)}</p>
        </details>
      ))}
    </div>
  );
}
