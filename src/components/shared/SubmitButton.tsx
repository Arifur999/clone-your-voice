import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

interface SubmitButtonProps {
  label: string;
  pendingLabel: string;
  isPending: boolean;
  disabled?: boolean;
}

export function SubmitButton({ label, pendingLabel, isPending, disabled = false }: SubmitButtonProps) {
  return (
    <Button type="submit" size="lg" disabled={isPending || disabled}>
      {isPending && <LoaderCircle className="animate-spin" aria-hidden="true" />}
      {isPending ? pendingLabel : label}
    </Button>
  );
}
