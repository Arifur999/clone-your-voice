"use client";

import Link from "next/link";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import type { AppText } from "@/lib/i18n/text";

interface NoApiYetProps {
  reason: AppText;
  // True where a free model on the user's own computer can do the same.
  hasLocalModels?: boolean;
}

export function NoApiYet({ reason, hasLocalModels = false }: NoApiYetProps) {
  const t = useT();

  return (
    <div className="rounded-lg border p-6">
      <p className="mb-4">{t(reason)}</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/settings">{t("Open API settings")}</Link>
        </Button>
        {hasLocalModels && (
          <Button asChild variant="outline">
            <Link href="/local">{t("No key? Use a free model on your computer")}</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
