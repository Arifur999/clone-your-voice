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
  const { workspace, model, speed } = engine;
  if (!workspace || !model) return null;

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
          hint={model.hasSpeed ? undefined : t("{model} only speaks at normal speed.", { model: model.label })}
        >
          <input
            id="speed"
            type="range"
            min={SPEED.min}
            max={SPEED.max}
            step={SPEED.step}
            value={speed}
            disabled={!model.hasSpeed}
            onChange={(event) => engine.setSpeed(Number(event.target.value))}
            className="block h-9 w-full accent-primary disabled:opacity-50"
          />
        </Field>
      </div>
      {workspace.error && <Message isError>{t(workspace.error)}</Message>}
    </div>
  );
}
