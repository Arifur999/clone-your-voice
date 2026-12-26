import type { Metadata } from "next";
import { Figtree, Hind_Siliguri } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });
const hindSiliguri = Hind_Siliguri({ subsets: ["bengali"], weight: ["400", "500", "600"], variable: "--font-hind-siliguri" });

export const metadata: Metadata = {
  title: { default: "Voice TTS", template: "%s | Voice TTS" },
  description: "Turn text into speech in your own voice.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${figtree.variable} ${hindSiliguri.variable} h-full antialiased`}>
      {/* suppressHydrationWarning: browser extensions add attributes to <body>. */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
