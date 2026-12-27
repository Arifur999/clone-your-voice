"use client";

import { LoaderCircle, MonitorCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useState, useTransition } from "react";
import { toast } from "sonner";
import { createLinkCodeAction } from "@/app/_actions/computer.actions";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { Button } from "@/components/ui/button";
import { useDesktop } from "@/hooks/useDesktop";
import { tellDesktop, type DesktopProblem } from "@/lib/desktop/bridge";
import type { AppText } from "@/lib/i18n/text";
import type { ComputerView } from "@/types/computer.types";

const PROBLEMS: Record<DesktopProblem, AppText> = {
  "wrong-code": "This did not work. Press Connect once more.",
  "too-many": "Too many tries. Wait 10 minutes.",
  full: "This website already has as many computers as it can take.",
  "no-website": "This did not work. Press Connect once more.",
  "no-internet": "The website could not be reached. Check the internet and try again.",
};

// Only inside the Windows app, on top of every page until its computer belongs to this account.
export function ConnectDesktop() {
  const t = useT();
  const router = useRouter();
  const desktop = useDesktop();
  const computerId = desktop?.computerId;
  // The website may hear a moment later than this page that the app is no longer linked.
  const [formerId, setFormerId] = useState<string>();
  if (computerId && computerId !== formerId) setFormerId(computerId);
  const [isAlwaysOn, setIsAlwaysOn] = useState(true);
  // The computer of this account. Undefined until that is known.
  const [linked, setLinked] = useState<ComputerView | null>();
  const [isPending, startTransition] = useTransition();
  const [refusal, setRefusal] = useState<AppText | null>(null);

  const receive = useEffectEvent((found: ComputerView | null) => {
    const isNew = found !== null && found.id === computerId && linked !== undefined;
    setLinked(found);
    if (!isNew) return;
    toast.success(t("This computer is connected"));
    router.refresh();
  });

  useEffect(() => {
    if (computerId === undefined) return;
    let isOver = false;
    void fetch("/api/computer", { method: "POST" })
      .then(async (response) => {
        const found = response.ok ? ((await response.json()) as ComputerView | null) : undefined;
        if (!isOver && found !== undefined) receive(found);
      })
      // Without the internet there is nothing to connect with.
      .catch(() => undefined);
    return () => {
      isOver = true;
    };
  }, [computerId]);

  if (!desktop || linked === undefined || (linked && linked.id === computerId)) return null;

  const connect = () =>
    startTransition(async () => {
      const { data, message } = await createLinkCodeAction().catch((): { data?: undefined; message: AppText } => ({ message: PROBLEMS["no-internet"] }));
      setRefusal(data ? null : message);
      if (!data) return;
      if (desktop.startsWithWindows !== null) tellDesktop({ type: "start-with-windows", isOn: isAlwaysOn });
      tellDesktop({ type: "link", code: data.code });
    });
  const isConnecting = isPending || desktop.isLinking;
  const reason = refusal ?? (desktop.problem && PROBLEMS[desktop.problem]);

  return (
    <section aria-labelledby="connect-title" className="mb-8 space-y-4 rounded-lg border border-primary p-5">
      <div className="space-y-1">
        <h2 id="connect-title" className="text-lg font-semibold">
          {t("Connect this computer")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("Then it makes your voices for free, and you can use it from anywhere, also from your phone.")}</p>
        {linked && linked.id !== formerId && <p className="text-sm">{t("{name} is connected to your account now. This computer takes its place.", { name: linked.name })}</p>}
      </div>
      {desktop.startsWithWindows !== null && (
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={isAlwaysOn} onChange={(event) => setIsAlwaysOn(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
          {t("Start this app with Windows, so the computer can always be reached")}
        </label>
      )}
      {reason && !isConnecting && <Message isError>{t(reason)}</Message>}
      <Button type="button" size="lg" disabled={isConnecting} onClick={connect}>
        {isConnecting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <MonitorCheck aria-hidden="true" />}
        {t(isConnecting ? "Connecting..." : "Connect")}
      </Button>
    </section>
  );
}
