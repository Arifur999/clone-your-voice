"use client";

import Link from "next/link";
import { ApiModelFields } from "@/components/shared/ApiModelFields";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { LanguageSelect } from "@/components/shared/LanguageSelect";
import { Message } from "@/components/shared/Message";
import { NoApiYet } from "@/components/shared/NoApiYet";
import { Button } from "@/components/ui/button";
import type { Engine } from "@/hooks/useEngine";
import { SPEED } from "@/lib/limits";
import { localModel } from "@/lib/local/models";
import { ComputerStatus } from "./ComputerStatus";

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
  const computer = engine.computer && <ComputerStatus computer={engine.computer} isChosen={workspace.computer !== undefined} isCloning={isCloning} />;
  if (!engine.model) {
    return (
      <div className="@container space-y-5">
        <div className={GRID}>
          <ApiModelFields choice={engine.choice} />
        </div>
        {computer}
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
      </div>
    );
  }

  const local = localModel(engine.model.id);

  return (
    <div className="@container space-y-5">
      <div className={GRID}>
        <ApiModelFields choice={engine.choice} />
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
      {local && !local.speaks.includes(engine.language) && (
        <Message>{t("{name} was not made for this language, so it may sound wrong. Choose another model or language.", { name: local.name })}</Message>
      )}
      {workspace.error && <Message isError>{t(workspace.error)}</Message>}
      {computer}
    </div>
  );
}
