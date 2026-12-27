import { connection } from "next/server";
import { Suspense } from "react";
import { AccountButton } from "@/components/modules/Welcome/AccountButton";
import { Welcome } from "@/components/modules/Welcome/Welcome";
import { getUser } from "@/lib/auth";
import { pageTitle } from "@/lib/i18n/server";
import { getSettings } from "@/services/settings.services";

export const generateMetadata = pageTitle("Any text, in your own voice");

// For people who come back
async function ReturnButton() {
  return <AccountButton step={(await getUser()) ? "open" : "sign-in"} />;
}

// For people who are new
async function StartButton() {
  await connection();
  if (await getUser()) return <AccountButton step="open" />;
  return <AccountButton step={(await getSettings()).isSignUpOpen ? "sign-up" : "sign-in"} />;
}

// Open to everyone. A stranger who opens the front page is sent here (proxy.ts).
export default function WelcomePage() {
  const signIn = <AccountButton step="sign-in" />;
  return (
    <Welcome
      returnButton={
        <Suspense fallback={signIn}>
          <ReturnButton />
        </Suspense>
      }
      startButton={
        <Suspense fallback={signIn}>
          <StartButton />
        </Suspense>
      }
    />
  );
}
