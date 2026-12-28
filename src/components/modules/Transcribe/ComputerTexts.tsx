"use client";

import { removeJobAction } from "@/app/_actions/computer.actions";
import { correctTextAction } from "@/app/_actions/voice.actions";
import { DeleteButton } from "@/components/shared/DeleteButton";
import { useT } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";
import { SavedAt } from "@/components/shared/SavedAt";
import { useShowNewResults } from "@/hooks/useShowNewResults";
import { MAX_READINGS } from "@/lib/limits";
import type { HeardText as Heard } from "@/types/tts.types";
import { HeardText } from "./HeardText";

// The texts that the linked computer wrote down.
export function ComputerTexts({ texts }: { texts: Heard[] }) {
  const t = useT();
  useShowNewResults(texts.map(({ id }) => `heard-${id}`));
  if (texts.length === 0) return null;

  return (
    <section aria-labelledby="heard-title" className="space-y-5">
      <div className="space-y-1">
        <h2 id="heard-title" className="text-lg font-semibold">
          {t("Written down by your computer")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("What you change here is saved by itself.")} {t("Only the newest {count} are kept.", { count: MAX_READINGS })}
        </p>
      </div>
      <ul className="space-y-8">
        {texts.map(({ id, name, sentAt, text, problem }) => (
          <li key={id} className="space-y-3">
            {problem && <Message isError>{t(problem)}</Message>}
            <HeardText
              id={`heard-${id}`}
              label={
                <span className="min-w-0 leading-normal">
                  <span className="break-words">{name}</span>{" "}
                  <span className="font-normal text-muted-foreground">
                    <SavedAt date={sentAt} />
                  </span>
                </span>
              }
              given={text}
              onSave={(corrected) => correctTextAction({ id, text: corrected })}
            >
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
