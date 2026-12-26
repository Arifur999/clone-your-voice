"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";
import { cn } from "@/lib/utils";

const LINKS: { href: string; label: AppText }[] = [
  { href: "/", label: "Text to speech" },
  { href: "/voices", label: "Clone voice" },
  { href: "/dialogue", label: "Dialogue" },
  { href: "/voice-changer", label: "Voice changer" },
  { href: "/sound-effects", label: "Sound effects" },
  { href: "/dubbing", label: "Dubbing" },
  { href: "/transcribe", label: "Speech to text" },
  { href: "/settings", label: "API settings" },
];

const OWNER_LINKS: typeof LINKS = [...LINKS, { href: "/users", label: "Users" }];

export function AppNav({ isOwner }: { isOwner: boolean }) {
  const t = useT();
  const pathname = usePathname();
  const links = isOwner ? OWNER_LINKS : LINKS;

  return (
    <nav aria-label={t("Main")} className="mx-auto w-full max-w-4xl px-4">
      <ul className="-mx-3 flex flex-wrap">
        {links.map(({ href, label }) => {
          const isCurrent = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={isCurrent ? "page" : undefined}
                className={cn(
                  "block border-b-2 px-3 py-3 text-sm whitespace-nowrap outline-none focus-visible:bg-muted",
                  isCurrent ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
