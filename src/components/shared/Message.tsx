import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";

// Something the user has to read. Results of their own clicks use a toast instead.
export function Message({ isError = false, children }: { isError?: boolean; children: ReactNode }) {
  return (
    <Alert variant={isError ? "destructive" : "default"}>
      <CircleAlert aria-hidden="true" />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  );
}
