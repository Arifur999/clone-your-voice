"use client";

import Link from "next/link";
import { useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";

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

export const SignInLink = () => <AuthLink question="Have an account?" href="/login" text="Sign in" />;
export const SignUpLink = () => <AuthLink question="New here?" href="/signup" text="Create an account" />;
