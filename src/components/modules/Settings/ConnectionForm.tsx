"use client";

import { useState, type FormEvent } from "react";
import { saveConnectionAction } from "@/app/_actions/connection.actions";
import { Field } from "@/components/shared/Field";
import { Message } from "@/components/shared/Message";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/useAction";
import { PROVIDER_IDS, PROVIDERS, type ModelTask, type ProviderId } from "@/lib/providers/catalog";
import type { PublicConnection } from "@/types/tts.types";

const MODEL_KINDS: Record<ModelTask, string> = { speak: "speech", changeVoice: "voice changer", soundEffects: "sound effect" };

interface ConnectionFormProps {
  // Left out when adding a new API.
  connection?: PublicConnection;
  onClose?: () => void;
}

export function ConnectionForm({ connection, onClose }: ConnectionFormProps) {
  const [provider, setProvider] = useState<ProviderId>(connection?.provider ?? "fish");
  const { run, isPending, problem } = useAction();
  const info = PROVIDERS[provider];
  // Two forms can be open at once, so their field ids must differ.
  const idOf = (field: string) => `${connection?.id ?? "new"}-${field}`;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = { ...Object.fromEntries(new FormData(form)), provider, id: connection?.id };
    run(
      () => saveConnectionAction(values),
      () => {
        form.reset();
        onClose?.();
      },
    );
  };

  const modelField = (
    <Field
      id={idOf("models")}
      label={info.isCustom ? "Speech models" : `More ${MODEL_KINDS[info.addedModelsFor]} models (optional)`}
      hint={info.isCustom ? "Separate names with commas." : "Add a model id here when a new one comes out. Separate ids with commas."}
    >
      <Input id={idOf("models")} name="models" defaultValue={connection?.models.join(", ")} autoComplete="off" />
    </Field>
  );
  const defaultHint = (model: string) => (model ? `Empty uses ${model}.` : undefined);
  const otherModelFields = (
    <>
      {info.tasks.includes("transcribe") && (
        <Field id={idOf("transcribeModel")} label="Speech-to-text model (optional)" hint={defaultHint(info.transcribeModel)}>
          <Input id={idOf("transcribeModel")} name="transcribeModel" defaultValue={connection?.transcribeModel} autoComplete="off" />
        </Field>
      )}
      {info.tasks.includes("translate") && (
        <Field id={idOf("translateModel")} label="Translation model for dubbing (optional)" hint={defaultHint(info.translateModel)}>
          <Input id={idOf("translateModel")} name="translateModel" defaultValue={connection?.translateModel} autoComplete="off" />
        </Field>
      )}
    </>
  );
  const baseUrlField = (
    <Field id={idOf("baseUrl")} label="Base URL">
      <Input id={idOf("baseUrl")} name="baseUrl" type="url" defaultValue={connection?.baseUrl ?? info.defaultBaseUrl} autoComplete="off" />
    </Field>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {!connection && (
        <div className="space-y-2">
          <OptionSelect
            id={idOf("provider")}
            label="Provider"
            value={provider}
            options={PROVIDER_IDS.map((id) => ({ value: id, label: PROVIDERS[id].label }))}
            onChange={(id) => setProvider(id as ProviderId)}
          />
          <p className="text-sm text-muted-foreground">{info.summary}</p>
        </div>
      )}

      {/* The key refills the default values when another provider is chosen. */}
      <div key={provider} className="space-y-5">
        <Field id={idOf("name")} label="Name">
          <Input id={idOf("name")} name="name" defaultValue={connection?.name ?? (info.isCustom ? "" : info.label)} maxLength={60} autoComplete="off" />
        </Field>
        <Field
          id={idOf("apiKey")}
          label={info.isCustom ? "API key (optional)" : "API key"}
          hint={
            <>
              {connection?.hasKey ? "Leave empty to keep the saved key. " : "Stored encrypted on the server that runs this app. "}
              {info.keyUrl && (
                <a href={info.keyUrl} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
                  Get a {info.label} key
                </a>
              )}
            </>
          }
        >
          <Input id={idOf("apiKey")} name="apiKey" type="password" autoComplete="off" />
        </Field>

        {info.isCustom ? (
          <>
            {baseUrlField}
            {modelField}
            <Field id={idOf("voices")} label="Voices" hint="The voice names this API accepts, separated with commas.">
              <Input id={idOf("voices")} name="voices" defaultValue={connection?.voices.join(", ")} autoComplete="off" />
            </Field>
            {otherModelFields}
          </>
        ) : (
          <details className="rounded-lg border px-4 py-3">
            <summary className="cursor-pointer text-sm font-medium">Models and address</summary>
            <div className="mt-4 space-y-5">
              {modelField}
              {otherModelFields}
              {baseUrlField}
            </div>
          </details>
        )}
      </div>

      {problem && <Message isError>{problem.message}</Message>}

      <div className="flex flex-wrap gap-3">
        <SubmitButton label={connection ? "Test and save" : "Test and add"} pendingLabel="Testing..." isPending={isPending} />
        {onClose && (
          <Button type="button" variant="outline" size="lg" onClick={onClose}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
