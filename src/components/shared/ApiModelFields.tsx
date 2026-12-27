"use client";

import { useT } from "@/components/shared/Language";
import { OptionSelect } from "@/components/shared/OptionSelect";
import type { ApiChoice } from "@/hooks/useApiChoice";

interface ApiModelFieldsProps {
  choice: ApiChoice;
  // True when a linked computer is one of them.
  hasComputer?: boolean;
}

export function ApiModelFields({ choice: { apis, api, model, setApiId, setModelId }, hasComputer = false }: ApiModelFieldsProps) {
  const t = useT();
  if (!api) return null;

  return (
    <>
      <OptionSelect id="api" label={t(hasComputer ? "Computer or API" : "API")} value={api.id} options={apis.map(({ id, name }) => ({ value: id, label: name }))} onChange={setApiId} />
      {model && (
        <OptionSelect
          id="model"
          label={t("Model")}
          value={model.id}
          options={api.models.map(({ id, label, hint }) => ({ value: id, label, hint: hint && t(hint) }))}
          onChange={setModelId}
        />
      )}
    </>
  );
}
