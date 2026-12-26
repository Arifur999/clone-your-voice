"use client";

import { useT } from "@/components/shared/Language";
import { Skeleton } from "@/components/ui/skeleton";

export function PageSkeleton() {
  const t = useT();

  return (
    <div className="space-y-4" role="status" aria-label={t("Loading")}>
      <Skeleton className="h-44 w-full" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
      <Skeleton className="h-10 w-40" />
    </div>
  );
}
