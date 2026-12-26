import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthCard } from "@/components/modules/Auth/AuthCard";
import { SignUpLink } from "@/components/modules/Auth/AuthLinks";
import { LoginForm } from "@/components/modules/Auth/LoginForm";
import { getSettings } from "@/services/settings.services";

export const metadata: Metadata = { title: "Sign in" };

async function SignUpWhenOpen() {
  // The owner can open and close this at any time.
  await connection();
  return (await getSettings()).isSignUpOpen && <SignUpLink />;
}

export default function LoginPage() {
  return (
    <AuthCard title="Voice TTS" description="Sign in to use your voice.">
      <LoginForm />
      <Suspense>
        <SignUpWhenOpen />
      </Suspense>
    </AuthCard>
  );
}
