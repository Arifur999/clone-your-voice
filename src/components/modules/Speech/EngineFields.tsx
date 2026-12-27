"use client";

import type { ReactNode } from "react";
import { ApiModelFields } from "@/components/shared/ApiModelFields";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { Message } from "@/components/shared/Message";
import type { Engine } from "@/hooks/useEngine";
import { SPEED } from "@/lib/limits";

// `children` is the voice field, which only plain speech has here.
export function EngineFields({ engine, children }: { engine: Engine; children?: ReactNode }) {
  const t = useT();
  const { workspace, speed } = engine;
  if (!workspace || !engine.model) return null;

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
    </div>
  );
}
