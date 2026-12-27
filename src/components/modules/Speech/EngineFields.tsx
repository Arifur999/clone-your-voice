"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ApiModelFields } from "@/components/shared/ApiModelFields";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { Message } from "@/components/shared/Message";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { Button } from "@/components/ui/button";
import type { Engine } from "@/hooks/useEngine";
import { SPEED } from "@/lib/limits";
import { ComputerStatus } from "./ComputerStatus";

// `children` is the voice field, which only plain speech has here.
export function EngineFields({ engine, children }: { engine: Engine; children?: ReactNode }) {
  const t = useT();
  const { workspace, speed } = engine;
  // The text can already be written. Only what speaks it is missing.
  if (!workspace) return <NoApiYet reason="Choose what speaks your text: a voice API, or a free model on your own computer." hasLocalModels />;
  const computer = engine.computer && <ComputerStatus computer={engine.computer} isChosen={workspace.computer !== undefined} />;
  if (!engine.model) {
    return (
      <div className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <ApiModelFields choice={engine.choice} />
        </div>
        {computer}
        <div className="space-y-4 rounded-lg border p-4">
          <p>{t("This computer has no voice model yet. Download one, then it can speak your text.")}</p>
          <Button asChild>
            <Link href="/local">{t("Choose a model")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <ApiModelFields choice={engine.choice} />
        {children}
        <LanguageSelect value={engine.language} onChange={engine.setLanguage} />
        <Field
          id="speed"
          label={
            <>
              {t("Speed")} <span className="font-normal text-muted-foreground tabular-nums">{`${speed.toFixed(2)}x`}</span>
            </>
          }
        >
          <input
            id="speed"
            type="range"
            min={SPEED.min}
            max={SPEED.max}
            step={SPEED.step}
            value={speed}
            onChange={(event) => engine.setSpeed(Number(event.target.value))}
            className="block h-9 w-full accent-primary"
          />
        </Field>
      </div>
      {workspace.error && <Message isError>{t(workspace.error)}</Message>}
      {computer}
    </div>
  );
}
