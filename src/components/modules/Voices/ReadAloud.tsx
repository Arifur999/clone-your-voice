import type { LanguageCode } from "@/lib/languages";

export function ReadAloud({ text, language }: { text: string; language: LanguageCode }) {
  return (
    <p lang={language} dir="auto" className="rounded-lg border bg-muted p-4 text-lg leading-loose">
      {text}
    </p>
  );
}
