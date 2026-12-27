"use client";

import Link from "next/link";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { SETUP_STEPS } from "@/lib/local/setup";

// On every step but the first, as long as no computer is linked.
export function LinkFirst() {
  const t = useT();
  return (
    <div className="space-y-4 rounded-lg border p-5">
      <p>{t("Link your computer first. This step comes after that.")}</p>
      <Button asChild>
        <Link href={SETUP_STEPS.link.href}>{t("Link your computer")}</Link>
      </Button>
    </div>
  );
}
