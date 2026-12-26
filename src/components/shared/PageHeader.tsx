"use client";

import { useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";

export function PageHeader({ title, description }: { title: AppText; description: AppText }) {
  const t = useT();

  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold">{t(title)}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t(description)}</p>
    </div>
  );
}
