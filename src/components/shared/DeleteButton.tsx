"use client";

import { Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useQuickAction } from "@/hooks/useQuickAction";
import type { ActionResult } from "@/types/tts.types";

interface DeleteButtonProps {
  // Names the thing on the button itself, such as "Delete audio".
  label: string;
  title: string;
  consequence: string;
  action: () => Promise<ActionResult>;
  icon?: ReactNode;
}

export function DeleteButton({ label, title, consequence, action, icon = <Trash2 aria-hidden="true" /> }: DeleteButtonProps) {
  const { run, isPending } = useQuickAction();

  return (
    <ConfirmDialog title={title} consequence={consequence} label={label} isDestructive onConfirm={() => run(action)}>
      <Button variant="outline" size="icon" disabled={isPending} aria-label={label} title={label}>
        {icon}
      </Button>
    </ConfirmDialog>
  );
}
