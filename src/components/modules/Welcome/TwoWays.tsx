"use client";

import { useT } from "@/components/shared/Language";
import type { AppText } from "@/lib/i18n/text";

const WAYS: { title: AppText; price: AppText; needs: AppText; time: AppText; bangla: AppText }[] = [
  {
    title: "On your own computer",
    price: "Free",
    needs: "Windows 10 or 11, and about 10 GB of free space",
    time: "A few seconds with a strong graphics card, a minute or more without one",
    bangla: "Yes, with the model OmniVoice, but not to earn money with",
  },
  {
    title: "With a voice API",
    price: "What the API asks. Some have a free plan",
    needs: "The key of a voice API, such as Google Gemini or Fish Audio",
    time: "A few seconds",
    bangla: "Depends on the API",
  },
];

export function TwoWays() {
  const t = useT();

  return (
    <div className="grid gap-10 md:grid-cols-2">
      {WAYS.map(({ title, price, needs, time, bangla }) => (
        <div key={t(title)}>
          <h3 className="text-lg font-semibold">{t(title)}</h3>
          <dl className="mt-3 divide-y border-y [&_dt]:text-sm [&_dt]:text-muted-foreground [&>div]:py-3">
            <div>
              <dt>{t("Price")}</dt>
              <dd>{t(price)}</dd>
            </div>
            <div>
              <dt>{t("You need")}</dt>
              <dd>{t(needs)}</dd>
            </div>
            <div>
              <dt>{t("A sentence takes")}</dt>
              <dd>{t(time)}</dd>
            </div>
            <div>
              <dt>{t("Bangla")}</dt>
              <dd>{t(bangla)}</dd>
            </div>
          </dl>
        </div>
      ))}
    </div>
  );
}
