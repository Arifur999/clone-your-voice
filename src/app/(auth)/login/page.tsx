import { connection } from "next/server";
import { Suspense } from "react";
import { AuthCard } from "@/components/modules/Auth/AuthCard";
import { SignUpLink, TermsLink } from "@/components/modules/Auth/AuthLinks";
import { LoginForm } from "@/components/modules/Auth/LoginForm";
import { pageTitle } from "@/lib/i18n/server";
import { getSettings } from "@/services/settings.services";

export const generateMetadata = pageTitle("Sign in");

async function SignUpWhenOpen() {
  // The owner can open and close this at any time.
  await connection();
  return (await getSettings()).isSignUpOpen && <SignUpLink />;
}

export default function LoginPage() {
  return (
    <AuthCard title="Sign in" description="Sign in to use your voice.">
      <LoginForm />
      <Suspense>
        <SignUpWhenOpen />
      </Suspense>
      <TermsLink className="mt-4" />
    </AuthCard>
  );
}
