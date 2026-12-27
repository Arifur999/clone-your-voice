"use client";

import { removeJobAction } from "@/app/_actions/computer.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { useShowNewResults } from "@/hooks/useShowNewResults";
import type { HeardText as Heard } from "@/types/tts.types";
import { HeardText } from "./HeardText";

// The texts that the linked computer wrote down. They stay until the user deletes them.
export function ComputerTexts({ texts }: { texts: Heard[] }) {
  const t = useT();
  useShowNewResults(texts.map(({ id }) => `heard-${id}`));
  if (texts.length === 0) return null;

  return (
    <section aria-labelledby="heard-title" className="space-y-5">
      <h2 id="heard-title" className="text-lg font-semibold">
        {t("Written down by your computer")}
      </h2>
      <ul className="space-y-8">
        {texts.map(({ id, name, text, problem }) => (
          <li key={id} className="space-y-3">
            {problem && <Message isError>{t(problem)}</Message>}
            <HeardText id={`heard-${id}`} label={name} given={text}>
              <DeleteButton
                label={t("Delete text")}
                title={t("Delete this text?")}
                consequence={t("The text of {name} is gone then. Your recording stays where it is.", { name })}
                action={() => removeJobAction(id)}
              />
            </HeardText>
          </li>
        ))}
      </ul>
    </section>
  );
}
