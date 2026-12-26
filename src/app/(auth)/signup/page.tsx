import { connection } from "next/server";
import { Suspense } from "react";
import { AuthCard } from "@/components/modules/Auth/AuthCard";
import { SignInLink } from "@/components/modules/Auth/AuthLinks";
import { SignUpForm } from "@/components/modules/Auth/SignUpForm";
import { PageSkeleton } from "@/components/shared/PageSkeleton";
import { pageTitle } from "@/lib/i18n/server";
import { getSettings } from "@/services/settings.services";

export const generateMetadata = pageTitle("Create an account");

async function SignUp() {
  // The owner can open and close this at any time.
  await connection();
  const { isSignUpOpen } = await getSettings();
  if (!isSignUpOpen) {
    return (
      <AuthCard title="New accounts are closed" description="Ask the owner of this app for an invite link.">
        <SignInLink />
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Create an account" description="You get your own voices and audio, and use your own API keys.">
      <SignUpForm />
      <SignInLink />
    </AuthCard>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SignUp />
    </Suspense>
  );
}
