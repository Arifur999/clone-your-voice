"use client";

import { useState } from "react";
import type { ModelOption } from "@/types/tts.types";

export interface ApiOption {
  id: string;
  name: string;
  models: ModelOption[];
}

// Which API and model a form uses. After a switch to another API, a model that it does not
// have falls back to its first one.
export function useApiChoice(apis: ApiOption[], start?: { connectionId: string; modelId: string }) {
  const [apiId, setApiId] = useState(start?.connectionId);
  const [modelId, setModelId] = useState(start?.modelId);

  const api = apis.find(({ id }) => id === apiId) ?? apis[0];
  const model = api?.models.find(({ id }) => id === modelId) ?? api?.models[0];
  // Tells one choice from another.
  const key = `${api?.id}/${model?.id}`;
  return { apis, api, model, key, setApiId, setModelId };
}

export type ApiChoice = ReturnType<typeof useApiChoice>;
