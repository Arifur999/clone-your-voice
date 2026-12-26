"use client";

import { Button } from "@/components/ui/button";

export default function RootError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center">
      <h1 className="text-lg font-semibold">This page could not load</h1>
      <p className="max-w-md text-sm text-muted-foreground">Your saved audio is not affected. The terminal running the app shows the reason.</p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
