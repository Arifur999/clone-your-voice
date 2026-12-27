"use client";

import {
  AudioLines,
  AudioWaveform,
  Captions,
  Clapperboard,
  KeyRound,
  LogOut,
  Menu,
  MessagesSquare,
  Mic,
  Monitor,
  Music,
  Users,
  Volume2,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type KeyboardEvent } from "react";
import { useT } from "@/components/shared/Language";
import { LanguageSwitch } from "@/components/shared/LanguageSwitch";
import { Button } from "@/components/ui/button";
import type { AppText } from "@/lib/i18n/text";
import { TERMS_PAGE } from "@/lib/terms";
import { cn } from "@/lib/utils";
import { LEARNING_VIDEO } from "@/lib/welcome";

interface NavLink {
  href: string;
  label: AppText;
  icon: LucideIcon;
}

const VOICE_LINKS: NavLink[] = [
  { href: "/", label: "Voice panel", icon: Volume2 },
  { href: "/voices", label: "Clone voice", icon: Mic },
  { href: "/dubbing", label: "Dubbing", icon: Clapperboard },
  { href: "/dialogue", label: "Dialogue", icon: MessagesSquare },
  { href: "/voice-changer", label: "Voice changer", icon: AudioWaveform },
  { href: "/sound-effects", label: "Sound effects", icon: Music },
  { href: "/transcribe", label: "Speech to text", icon: Captions },
];

const SETTINGS_LINKS: NavLink[] = [
  { href: "/local", label: "On your computer", icon: Monitor },
  { href: "/settings", label: "API settings", icon: KeyRound },
];
const OWNER_LINKS: NavLink[] = [...SETTINGS_LINKS, { href: "/users", label: "Users", icon: Users }];

function NavLinks({ links, onOpen }: { links: NavLink[]; onOpen: () => void }) {
  const t = useT();
  const pathname = usePathname();

  return (
    <ul className="space-y-1">
      {links.map(({ href, label, icon: Icon }) => {
        // The setup of a computer has pages of its own.
        const isCurrent = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onOpen}
              aria-current={isCurrent ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-lg px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 lg:h-10",
                isCurrent ? "bg-muted font-medium" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
              )}
            >
              <Icon className={cn("size-4 shrink-0", isCurrent && "text-primary")} aria-hidden="true" />
              {t(label)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

interface AppHeaderProps {
  userName?: string;
  isOwner?: boolean;
}

// A sidebar on a computer. On a phone, a bar with a button that opens the same menu.
export function AppHeader({ userName, isOwner = false }: AppHeaderProps) {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key === "Escape") close();
  };

  return (
    <header
      onKeyDown={closeOnEscape}
      className="sticky top-0 z-40 border-b bg-background lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-b-0"
    >
      <div className="flex h-14 shrink-0 items-center gap-2 px-4">
        <p className="mr-auto flex shrink-0 items-center gap-2 font-semibold">
          <AudioLines className="size-5 text-primary" aria-hidden="true" />
          Voice TTS
        </p>
        <LanguageSwitch />
        <Button type="button" variant="outline" className="lg:hidden" aria-expanded={isOpen} aria-controls="app-menu" onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          {t("Menu")}
        </Button>
      </div>
      <div
        id="app-menu"
        className={cn(
          "absolute inset-x-0 top-full max-h-[calc(100dvh-3.5rem)] flex-col gap-4 overflow-y-auto border-b bg-background p-3 lg:static lg:flex lg:max-h-none lg:flex-1 lg:border-b-0",
          isOpen ? "flex" : "hidden",
        )}
      >
        <nav aria-label={t("Main")} className="space-y-4">
          <NavLinks links={VOICE_LINKS} onOpen={close} />
          <div className="border-t pt-4">
            <NavLinks links={isOwner ? OWNER_LINKS : SETTINGS_LINKS} onOpen={close} />
          </div>
        </nav>
        <form action="/logout" method="post" className="flex items-center gap-2 border-t pt-3 pl-3 lg:mt-auto">
          <p className="mr-auto min-w-0 truncate text-sm text-muted-foreground">{userName}</p>
          <Button type="submit" variant="ghost" size="sm">
            <LogOut aria-hidden="true" />
            {t("Sign out")}
          </Button>
        </form>
        <p className="-mt-3 flex flex-wrap gap-x-4 pb-1 pl-3 text-xs text-muted-foreground [&_a]:underline-offset-4 [&_a]:outline-none [&_a:focus-visible]:underline [&_a:hover]:underline">
          <Link href={LEARNING_VIDEO}>{t("Learning video")}</Link>
          <Link href={TERMS_PAGE}>{t("Terms and privacy")}</Link>
        </p>
      </div>
    </header>
  );
}
