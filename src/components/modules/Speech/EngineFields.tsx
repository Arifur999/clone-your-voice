"use client";

import { ApiModelFields } from "@/components/shared/ApiModelFields";
import { ComputerStatus } from "@/components/shared/ComputerStatus";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { Message } from "@/components/shared/Message";
import { ModelLanguageNote } from "@/components/shared/ModelLanguageNote";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { NoModelYet } from "@/components/shared/NoModelYet";
import type { Engine } from "@/hooks/useEngine";
import { SPEED } from "@/lib/limits";

interface EngineFieldsProps {
  engine: Engine;
  isCloning?: boolean;
}

// As many columns as there is room for.
const GRID = "grid gap-5 @md:grid-cols-2";

export function EngineFields({ engine, isCloning = false }: EngineFieldsProps) {
  const t = useT();
  const { workspace, speed } = engine;
  // The text can already be written. Only what speaks it is missing.
  if (!workspace) {
    return (
      <NoApiYet
        reason={
          isCloning
            ? "Your own voice needs an API that can clone, such as Fish Audio, or a free model on your own computer."
            : "Choose what speaks your text: a voice API, or a free model on your own computer."
        }
        hasLocalModels
      />
    );
  }
  const computer = engine.computer && (
    <ComputerStatus
      computer={engine.computer}
      isChosen={workspace.computer !== undefined}
      listensFor={isCloning ? "Cloning also needs a speech-to-text model, to know what your sample says." : null}
    />
  );
  if (!engine.model) {
    return (
      <div className="@container space-y-5">
        <div className={GRID}>
          <ApiModelFields choice={engine.choice} hasComputer={engine.computer !== undefined} />
        </div>
        {computer}
        <NoModelYet isCloning={isCloning} />
      </div>
    );
  }

  return (
    <div className="@container space-y-5">
      <div className={GRID}>
        <ApiModelFields choice={engine.choice} hasComputer={engine.computer !== undefined} />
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
      <ModelLanguageNote modelId={engine.model.id} language={engine.language} />
      {workspace.error && <Message isError>{t(workspace.error)}</Message>}
      {computer}
    </div>
  );
}
