"use client";

import { OptionSelect } from "@/components/shared/OptionSelect";
import type { ApiChoice } from "@/hooks/useApiChoice";

export function ApiModelFields({ choice: { apis, api, model, setApiId, setModelId } }: { choice: ApiChoice }) {
  if (!api || !model) return null;

  return (
    <>
      <OptionSelect id="api" label="API" value={api.id} options={apis.map(({ id, name }) => ({ value: id, label: name }))} onChange={setApiId} />
      <OptionSelect
        id="model"
        label="Model"
        value={model.id}
        options={api.models.map(({ id, label, hint }) => ({ value: id, label, hint }))}
        onChange={setModelId}
      />
    </>
  );
}
