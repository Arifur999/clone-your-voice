"use client";

import { useState, type FormEvent } from "react";
import { saveConnectionAction } from "@/app/_actions/connection.actions";
import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { OptionSelect } from "@/components/shared/OptionSelect";
import { SubmitButton } from "@/components/shared/SubmitButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAction } from "@/hooks/useAction";
import type { AppText } from "@/lib/i18n/text";
import { PROVIDER_IDS, PROVIDERS, type ModelTask, type ProviderId } from "@/lib/providers/catalog";
import type { PublicConnection } from "@/types/tts.types";

const MORE_MODELS: Record<ModelTask, AppText> = {
  speak: "More speech models (optional)",
  changeVoice: "More voice changer models (optional)",
  soundEffects: "More sound effect models (optional)",
};

interface ConnectionFormProps {
  // Whether this user may use a program that runs next to the app.
  mayUseLocal: boolean;
  // Left out when adding a new API.
  connection?: PublicConnection;
  onClose?: () => void;
}

export function ConnectionForm({ mayUseLocal, connection, onClose }: ConnectionFormProps) {
  const t = useT();
  const [provider, setProvider] = useState<ProviderId>(connection?.provider ?? "fish");
  // The fields keep their own text, so only that something changed is known here.
  const [changes, setChanges] = useState(0);
  const { run, isPending, problem } = useAction(provider, [changes]);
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
      label={t(info.isCustom ? "Speech models" : MORE_MODELS[info.addedModelsFor])}
      hint={t(info.isCustom ? "Separate names with commas." : "Add a model id here when a new one comes out. Separate ids with commas.")}
    >
      <Input id={idOf("models")} name="models" defaultValue={connection?.models.join(", ")} autoComplete="off" />
    </Field>
  );
  const defaultHint = (model: string) => (model ? t("Empty uses {model}.", { model }) : undefined);
  const otherModelFields = (
    <>
      {info.tasks.includes("transcribe") && (
        <Field id={idOf("transcribeModel")} label={t("Speech-to-text model (optional)")} hint={defaultHint(info.transcribeModel)}>
          <Input id={idOf("transcribeModel")} name="transcribeModel" defaultValue={connection?.transcribeModel} autoComplete="off" />
        </Field>
      )}
      {info.tasks.includes("translate") && !info.isOnThisComputer && (
        <Field id={idOf("translateModel")} label={t("Translation model for dubbing (optional)")} hint={defaultHint(info.translateModel)}>
          <Input id={idOf("translateModel")} name="translateModel" defaultValue={connection?.translateModel} autoComplete="off" />
        </Field>
      )}
    </>
  );
  const baseUrlField = (
    <Field id={idOf("baseUrl")} label={t("Base URL")}>
      <Input id={idOf("baseUrl")} name="baseUrl" type="url" defaultValue={connection?.baseUrl ?? info.defaultBaseUrl} autoComplete="off" />
    </Field>
  );

  return (
    <form onSubmit={handleSubmit} onChange={() => setChanges((count) => count + 1)} className="space-y-5">
      {!connection && (
        <div className="space-y-2">
          <OptionSelect
            id={idOf("provider")}
            label={t("Provider")}
            value={provider}
            options={PROVIDER_IDS.filter((id) => mayUseLocal || !PROVIDERS[id].isOnThisComputer).map((id) => ({ value: id, label: PROVIDERS[id].isCustom ? t("Other (OpenAI format)") : PROVIDERS[id].label }))}
            onChange={(id) => setProvider(id as ProviderId)}
          />
          <p className="text-sm text-muted-foreground">{t(info.summary)}</p>
        </div>
      )}

      {/* The key refills the default values when another provider is chosen. */}
      <div key={provider} className="space-y-5">
        <Field id={idOf("name")} label={t("Name")}>
          <Input id={idOf("name")} name="name" defaultValue={connection?.name ?? (info.isCustom ? "" : info.label)} maxLength={60} autoComplete="off" />
        </Field>
        <Field
          id={idOf("apiKey")}
          label={t(info.needsKey ? "API key" : "API key (optional)")}
          hint={
            <>
              {t(connection?.hasKey ? "Leave empty to keep the saved key." : "Stored encrypted on the server that runs this app.")}{" "}
              {info.keyUrl && (
                <a href={info.keyUrl} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-4">
                  {t("Get a {api} key", { api: info.label })}
                </a>
              )}
              {info.keyNote && <span className="mt-1 block">{t(info.keyNote)}</span>}
            </>
          }
        >
          <Input id={idOf("apiKey")} name="apiKey" type="password" autoComplete="off" />
        </Field>

        {info.isCustom ? (
          <>
            {baseUrlField}
            {modelField}
            <Field id={idOf("voices")} label={t("Voices")} hint={t("The voice names this API accepts, separated with commas.")}>
              <Input id={idOf("voices")} name="voices" defaultValue={connection?.voices.join(", ")} autoComplete="off" />
            </Field>
            {otherModelFields}
          </>
        ) : (
          <details className="rounded-lg border px-4 py-3">
            <summary className="cursor-pointer text-sm font-medium">{t("Models and address")}</summary>
            <div className="mt-4 space-y-5">
              {modelField}
              {otherModelFields}
              {baseUrlField}
            </div>
          </details>
        )}
      </div>

      {problem && <Message isError>{t(problem.message)}</Message>}

      <div className="flex flex-wrap gap-3">
        <SubmitButton label={t(connection ? "Test and save" : "Test and add")} pendingLabel={t("Testing...")} isPending={isPending} />
        {onClose && (
          <Button type="button" variant="outline" size="lg" onClick={onClose}>
            {t("Cancel")}
          </Button>
        )}
      </div>
    </form>
  );
}
