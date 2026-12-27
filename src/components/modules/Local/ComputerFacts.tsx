"use client";

import { useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";
import type { Computer } from "@/lib/local/computer";

interface ComputerFactsProps {
  computer: Computer;
  // False where the memory is shown in fields of its own.
  hasMemory?: boolean;
}

export function ComputerFacts({ computer: { processor, threads, memoryGb, gpu, freeDiskGb }, hasMemory = true }: ComputerFactsProps) {
  const t = useT();
  const gigabytes = (value: number | null | undefined) => (value ? `${value} GB` : null);
  const threadCount = threads && t("{count} threads", { count: threads });

  const memory: [AppText, string | null][] = [
    ["Memory (RAM)", gigabytes(memoryGb)],
    // An Apple chip shares the computer's memory.
    ["Graphics memory", gpu?.maker === "apple" ? gigabytes(memoryGb) : gigabytes(gpu?.memoryGb)],
  ];
  const facts: [AppText, string | null][] = [
    ["Processor", [processor, threadCount].filter(Boolean).join(", ") || null],
    ["Graphics card", gpu?.name ?? null],
    ...(hasMemory ? memory : []),
    ...(freeDiskGb === null ? [] : [["Free disk space", gigabytes(freeDiskGb)] satisfies [AppText, string | null]]),
  ];

  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {facts.map(([label, value]) => (
        <div key={t(label)} className="min-w-0">
          <dt className="text-sm text-muted-foreground">{t(label)}</dt>
          <dd className="font-medium break-words">{value ?? t("Not found")}</dd>
        </div>
      ))}
    </dl>
  );
}
