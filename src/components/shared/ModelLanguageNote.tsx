"use client";

import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import type { LanguageCode } from "@/lib/languages";
import { localModel } from "@/lib/local/models";

// Shows when a free model does not know the language well.
export function ModelLanguageNote({ modelId, language }: { modelId: string; language: LanguageCode }) {
  const t = useT();
  const model = localModel(modelId);
  if (!model || model.speaks.includes(language)) return null;
  return <Message>{t("{name} was not made for this language, so it may sound wrong. Choose another model or language.", { name: model.name })}</Message>;
}
