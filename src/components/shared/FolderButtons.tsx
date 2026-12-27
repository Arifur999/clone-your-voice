"use client";

import { FolderPlus, X } from "lucide-react";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";
import { tellDesktop } from "@/lib/desktop/bridge";
import type { SharedFolder } from "@/types/computer.types";

const MAX_FOLDERS = 10;

// Which folders the website may look into. Only inside the Windows app, on that computer itself.
export function FolderButtons({ folders }: { folders: SharedFolder[] }) {
  const t = useT();

  return (
    <div className="space-y-3">
      {folders.length > 0 && (
        <ul className="divide-y">
          {folders.map(({ id, name }) => (
            <li key={id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
              <Button type="button" variant="ghost" size="sm" aria-label={t("Stop showing {name}", { name })} onClick={() => tellDesktop({ type: "remove-folder", id })}>
                <X aria-hidden="true" />
                {t("Remove")}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {folders.length < MAX_FOLDERS && (
        <Button type="button" variant={folders.length > 0 ? "outline" : "default"} onClick={() => tellDesktop({ type: "choose-folder" })}>
          <FolderPlus aria-hidden="true" />
          {t("Choose a folder")}
        </Button>
      )}
    </div>
  );
}
