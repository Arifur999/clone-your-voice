"use client";

import Link from "next/link";
import { useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";
import { TERMS_PAGE } from "@/lib/terms";
import { cn } from "@/lib/utils";

function AuthLink({ question, href, text }: { question: AppText; href: "/login" | "/signup"; text: AppText }) {
  const t = useT();

  return (
    <p className="mt-6 text-sm text-muted-foreground">
      {t(question)}{" "}
      <Link href={href} className="inline-block py-1 font-medium text-foreground underline underline-offset-4">
        {t(text)}
      </Link>
    </p>
  );
}

export function TermsLink({ className }: { className?: string }) {
  const t = useT();

  return (
    <Link href={TERMS_PAGE} className={cn("inline-block py-1 text-sm text-muted-foreground underline-offset-4 hover:underline", className)}>
      {t("Terms and privacy")}
    </Link>
  );
}

export const SignInLink = () => <AuthLink question="Have an account?" href="/login" text="Sign in" />;
export const SignUpLink = () => <AuthLink question="New here?" href="/signup" text="Create an account" />;
