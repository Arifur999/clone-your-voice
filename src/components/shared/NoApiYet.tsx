"use client";

import Link from "next/link";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import type { AppText } from "@/lib/i18n/text";

export function NoApiYet({ reason }: { reason: AppText }) {
  const t = useT();

  return (
    <div className="rounded-lg border p-6">
      <p className="mb-4">{t(reason)}</p>
      <Button asChild>
        <Link href="/settings">{t("Open API settings")}</Link>
      </Button>
    </div>
  );
}
