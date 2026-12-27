"use client";

import Link from "next/link";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import type { TextKey } from "@/lib/i18n/text";

const STEPS = {
  "sign-up": { href: "/signup", text: "Create account" },
  "sign-in": { href: "/login", text: "Sign in" },
  open: { href: "/", text: "Open the app" },
} as const satisfies Record<string, { href: string; text: TextKey }>;

export function AccountButton({ step }: { step: keyof typeof STEPS }) {
  const t = useT();
  const { href, text } = STEPS[step];

  return (
    <Button asChild size="lg" variant="outline">
      <Link href={href}>{t(text)}</Link>
    </Button>
  );
}
