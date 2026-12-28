import type { Metadata } from "next";
import { Figtree, Hind_Siliguri } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { LanguageProvider } from "@/components/shared/Language";
import { OneSound } from "@/components/shared/OneSound";
import { Toaster } from "@/components/ui/sonner";
import { getUiLanguage } from "@/lib/i18n/server";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const hindSiliguri = Hind_Siliguri({ subsets: ["bengali"], weight: ["400", "500", "600"], variable: "--font-hind-siliguri" });

export const metadata: Metadata = {
  title: { default: "Voice TTS", template: "%s | Voice TTS" },
  description: "Turn text into speech in your own voice.",
};

async function InChosenLanguage({ children }: { children: ReactNode }) {
  return <LanguageProvider initial={await getUiLanguage()}>{children}</LanguageProvider>;
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${figtree.variable} ${hindSiliguri.variable} h-full antialiased`}>
      {/* suppressHydrationWarning: browser extensions add attributes to <body>. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <Suspense>
          <InChosenLanguage>{children}</InChosenLanguage>
          <OneSound />
        </Suspense>
        {/* Without JavaScript nothing else is shown, and the chosen language is not known here. */}
        <noscript>
          <div className="mx-auto max-w-prose space-y-3 px-4 py-10">
            <p>{"Voice TTS needs JavaScript. Switch it on in your browser, and open this page again."}</p>
            <p lang="bn">{"Voice TTS চালাতে JavaScript লাগে। ব্রাউজারে এটি চালু করে পেজটি আবার খুলুন।"}</p>
          </div>
        </noscript>
        {/* At the top it would hide the menu and the name of the page. */}
        <Toaster position="bottom-center" />
      </body>
    </html>
  );
}
