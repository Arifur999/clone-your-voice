import Link from "next/link";
import { Button } from "@/components/ui/button";

export function NoApiYet({ reason }: { reason: string }) {
  return (
    <div className="rounded-lg border p-6">
      <p className="mb-4">{reason}</p>
      <Button asChild>
        <Link href="/settings">Open API settings</Link>
      </Button>
    </div>
  );
}
