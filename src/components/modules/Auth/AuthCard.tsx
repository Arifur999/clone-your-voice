import { AudioLines } from "lucide-react";

// The frame of the pages a signed-out visitor sees.
export function AuthCard({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <AudioLines className="size-8 text-primary" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-semibold">{title}</h1>
        <p className="mt-1 mb-6 text-sm text-muted-foreground">{description}</p>
        {children}
      </div>
    </main>
  );
}
