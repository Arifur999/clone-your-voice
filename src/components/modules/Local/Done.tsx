import { CircleCheck } from "lucide-react";
import type { ReactNode } from "react";

// Says that a step is finished. `children` is what can still be changed.
export function Done({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="space-y-4 rounded-lg border border-primary p-5">
      <p className="flex items-start gap-3 font-medium">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
        <span className="min-w-0 break-words">{title}</span>
      </p>
      {children}
    </div>
  );
}
