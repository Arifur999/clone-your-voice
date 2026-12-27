"use client";

import { useState, type FormEvent } from "react";
import { makeSoundAction } from "@/app/_actions/tools.actions";
import { ApiModelFields } from "@/components/shared/ApiModelFields";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/useAction";
import { useApiChoice, type ApiOption } from "@/hooks/useApiChoice";
import { useShowNewAudio } from "@/hooks/useShowNewAudio";
import { SOUND_SECONDS } from "@/lib/limits";

// Not translated, because the models want English.
const EXAMPLE = "Heavy rain on a tin roof, distant thunder";

export function SoundForm({ apis, start }: { apis: ApiOption[]; start?: { connectionId: string; modelId: string } }) {
  const t = useT();
  const choice = useApiChoice(apis, start);
  const [prompt, setPrompt] = useState("");
  const [seconds, setSeconds] = useState(SOUND_SECONDS.normal);
  const { run, isPending, problem } = useAction<string>(choice.key, [prompt, seconds]);
  const showNewAudio = useShowNewAudio();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    run(
      () => makeSoundAction({ toolId: choice.api?.id, toolModelId: choice.model?.id, prompt, seconds }),
      ({ data }) => showNewAudio(data),
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Field id="prompt" label={t("Sound")} hint={t("Describe it in English, which these models understand best.")}>
        <Textarea
          id="prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder={EXAMPLE}
          className="min-h-24 text-base leading-relaxed md:text-base"
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <ApiModelFields choice={choice} />
        <Field
          id="seconds"
          label={
            <>
              {t("Length")} <span className="font-normal text-muted-foreground tabular-nums">{seconds === 1 ? t("1 second") : t("{count} seconds", { count: seconds })}</span>
            </>
          }
        >
          <input
            id="seconds"
            type="range"
            min={SOUND_SECONDS.min}
            max={SOUND_SECONDS.max}
            value={seconds}
            onChange={(event) => setSeconds(Number(event.target.value))}
            className="block h-9 w-full accent-primary"
          />
        </Field>
      </div>
      {problem && <Message isError>{t(problem.message)}</Message>}
      <SubmitButton label={t("Make sound")} pendingLabel={t("Making...")} isPending={isPending} disabled={!prompt.trim()} />
    </form>
  );
}
