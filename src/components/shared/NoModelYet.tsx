"use client";

import Link from "next/link";
import { useT } from "@/components/shared/Language";
import { Button } from "@/components/ui/button";

// For a computer that is linked, but cannot speak yet.
export function NoModelYet({ isCloning = false }: { isCloning?: boolean }) {
  const t = useT();
  return (
    <div className="space-y-4 rounded-lg border p-4">
      <p>
        {t(
          isCloning
            ? "This computer has no voice model yet that can clone. Download one, then it can copy your voice."
            : "This computer has no voice model yet. Download one, then it can speak your text.",
        )}
      </p>
      <Button asChild>
        <Link href="/local/model">{t("Choose a model")}</Link>
      </Button>
    </div>
  );
}
