"use client";

import { Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/components/shared/Language";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
  const t = useT();
  const { run, isPending } = useQuickAction();

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="icon" disabled={isPending} aria-label={label} title={label}>
          {icon}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{consequence}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => run(action)}>
            {label}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
