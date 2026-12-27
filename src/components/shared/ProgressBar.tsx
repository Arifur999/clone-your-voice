import { cn } from "@/lib/utils";

interface ProgressBarProps {
  label: string;
  // Null while it is not known.
  percent: number | null;
}

export function ProgressBar({ label, percent }: ProgressBarProps) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent ?? undefined}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 min-w-40 overflow-hidden rounded-full bg-muted"
    >
      <div className={cn("h-full rounded-full bg-primary transition-[width]", percent === null && "animate-pulse")} style={{ width: `${percent ?? 100}%` }} />
    </div>
  );
}
