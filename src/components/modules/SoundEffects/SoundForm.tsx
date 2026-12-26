"use client";

import { useState, type FormEvent } from "react";
import { makeSoundAction } from "@/app/_actions/tools.actions";
import { ApiModelFields } from "@/components/shared/ApiModelFields";
import { Field } from "@/components/shared/Field";
import { Message } from "@/components/shared/Message";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { Textarea } from "@/components/ui/textarea";
import { useAction } from "@/hooks/useAction";
import { useApiChoice, type ApiOption } from "@/hooks/useApiChoice";
import { MAX_SOUND_PROMPT, SOUND_SECONDS } from "@/lib/limits";

export function SoundForm({ apis, start }: { apis: ApiOption[]; start?: { connectionId: string; modelId: string } }) {
  const choice = useApiChoice(apis, start);
  const [prompt, setPrompt] = useState("");
  const [seconds, setSeconds] = useState(SOUND_SECONDS.normal);
  const { run, isPending, problem } = useAction();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    run(() => makeSoundAction({ toolId: choice.api?.id, toolModelId: choice.model?.id, prompt, seconds }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Field id="prompt" label="Sound" hint="Describe it in English, which these models understand best.">
        <Textarea
          id="prompt"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          maxLength={MAX_SOUND_PROMPT}
          placeholder="Heavy rain on a tin roof, distant thunder"
          className="min-h-24 text-base leading-relaxed md:text-base"
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <ApiModelFields choice={choice} />
        <Field
          id="seconds"
          label={
            <>
              Length <span className="font-normal text-muted-foreground tabular-nums">{seconds} seconds</span>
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
      {problem && <Message isError>{problem.message}</Message>}
      <SubmitButton label="Make sound" pendingLabel="Making..." isPending={isPending} disabled={!prompt.trim()} />
    </form>
  );
}
