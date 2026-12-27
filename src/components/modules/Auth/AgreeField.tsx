"use client";

import Link from "next/link";
import { useState } from "react";
import { useT } from "@/components/shared/Language";
import { AGREE_FIELD } from "@/lib/agreeField";
import { TERMS_PAGE } from "@/lib/terms";

export function AgreeField() {
  const t = useT();
  // React sets a form back after its action, and nobody has to agree twice. That goes by the
  // default, so this must not be `checked`.
  const [isOn, setIsOn] = useState(false);

  return (
    <div className="space-y-1 text-sm">
      <label className="flex items-start gap-3">
        <input
          type="checkbox"
          name={AGREE_FIELD}
          defaultChecked={isOn}
          onChange={(event) => setIsOn(event.target.checked)}
          required
          className="mt-0.5 size-4 shrink-0 accent-primary"
        />
        {t("I have read the terms and agree to them. I only clone voices that I may use.")}
      </label>
      {/* In a new tab, so that what is filled in stays. */}
      <Link href={TERMS_PAGE} target="_blank" className="ml-7 inline-block py-1 font-medium underline underline-offset-4">
        {t("Read the terms")}
      </Link>
    </div>
  );
}
