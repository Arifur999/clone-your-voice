"use client";

import { Copy, Download, KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { createLinkCodeAction } from "@/app/_actions/computer.actions";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/useAction";
import { HELPER_FILE } from "@/lib/computer/helperVersion";
import { Step } from "./Step";

const LOOK_MS = 3_000;

interface LinkCode {
  code: string;
  until: number;
}

function CodeBox({ code, until }: LinkCode) {
  const t = useT();
  const router = useRouter();
  const [isOld, setIsOld] = useState(false);

  // The page changes by itself once the helper has used the code.
  useEffect(() => {
    if (isOld) return;
    const timer = setInterval(async () => {
      if (Date.now() > until) return setIsOld(true);
      const response = await fetch("/api/computer", { method: "POST" }).catch(() => null);
      if (response?.ok && (await response.json())) router.refresh();
    }, LOOK_MS);
    return () => clearInterval(timer);
  }, [isOld, until, router]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(t("Code copied"));
    } catch {
      toast.error(t("The browser did not allow copying. Type the code instead."));
    }
  };

  if (isOld) return <Message>{t("This code is too old. Get a new one.")}</Message>;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <output aria-label={t("Code")} className="rounded-lg border border-primary px-4 py-2 font-mono text-2xl font-semibold tracking-widest">
          {code}
        </output>
        <Button type="button" variant="outline" onClick={copy}>
          <Copy aria-hidden="true" />
          {t("Copy")}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">{t("It works once, for 10 minutes. This page changes by itself when the computer is linked.")}</p>
    </div>
  );
}

// From nothing to a computer that this website can use.
export function LinkComputer() {
  const t = useT();
  const [code, setCode] = useState<LinkCode | null>(null);
  const { run, isPending, problem } = useAction<LinkCode>();

  return (
    <section aria-labelledby="link-title" className="space-y-5 rounded-lg border border-primary p-5">
      <div className="space-y-2">
        <h2 id="link-title" className="text-lg font-semibold">
          {t("Link your computer")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("Install a small helper on your Windows computer once. After that you do everything from this website, also from your phone, and your computer makes the voice.")}
        </p>
      </div>
      <ol className="space-y-6">
        <Step number={1} title={t("Download the helper on the computer you want to link")}>
          <Button asChild>
            <a href={HELPER_FILE} download>
              <Download aria-hidden="true" />
              {t("Download the helper for Windows")}
            </a>
          </Button>
        </Step>
        <Step number={2} title={t("Open the downloaded file")}>
          <p className="text-sm text-muted-foreground">
            {t("Windows does not know this small app yet, so it may warn you. Then press More info and Run anyway.")}
          </p>
        </Step>
        <Step number={3} title={t("Type this code into the helper")}>
          {code && <CodeBox key={code.code} {...code} />}
          {problem && <Message isError>{t(problem.message)}</Message>}
          <Button type="button" variant={code ? "outline" : "default"} disabled={isPending} onClick={() => run(createLinkCodeAction, ({ data }) => setCode(data ?? null))}>
            <KeyRound aria-hidden="true" />
            {t(code ? "Get a new code" : "Show my code")}
          </Button>
        </Step>
      </ol>
    </section>
  );
}
