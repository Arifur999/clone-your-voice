"use client";

import { AudioLines } from "lucide-react";
import Link from "next/link";
import { useT } from "@/components/shared/Language";
import { LanguageSwitch } from "@/components/shared/LanguageSwitch";
import type { AppText } from "@/lib/i18n/text";
import { WELCOME_PAGE } from "@/lib/welcome";

// The frame of the pages a signed-out visitor sees.
export function AuthCard({ title, description, children }: { title: AppText; description: AppText; children?: React.ReactNode }) {
  const t = useT();

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-between">
          <Link href={WELCOME_PAGE} className="flex items-center gap-2 rounded-lg font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <AudioLines className="size-6 text-primary" aria-hidden="true" />
            Voice TTS
          </Link>
          <LanguageSwitch />
        </div>
        <h1 className="mt-6 text-2xl font-semibold">{t(title)}</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">{t(description)}</p>
        {children}
      </div>
    </main>
  );
}
