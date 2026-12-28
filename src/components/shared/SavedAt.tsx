"use client";

import { useLanguage } from "@/components/shared/Language";
import { formatDate } from "@/lib/i18n/language";

export function SavedAt({ date }: { date: string }) {
  const { language } = useLanguage();
  // The server and the browser may write a Bangla date a little differently.
  return (
    <time dateTime={date} suppressHydrationWarning>
      {formatDate(date, language)}
    </time>
  );
}
