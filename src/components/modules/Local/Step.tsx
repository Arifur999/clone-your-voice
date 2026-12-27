import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StepProps {
  number: number;
  title: string;
  isDone?: boolean;
  children?: ReactNode;
}

export function Step({ number, title, isDone = false, children }: StepProps) {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden="true"
        className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border text-sm tabular-nums", isDone && "border-primary bg-primary text-primary-foreground")}
      >
        {isDone ? <Check className="size-4" /> : number}
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <p className="font-medium">{title}</p>
        {children}
      </div>
    </li>
  );
}
