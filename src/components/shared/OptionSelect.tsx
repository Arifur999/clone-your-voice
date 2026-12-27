"use client";

import { Field } from "@/components/shared/Field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Option {
  value: string;
  label: string;
  hint?: string;
}

interface OptionSelectProps {
  id: string;
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}

const OptionText = ({ label, hint }: Option) => (
  <span>
    {label} {hint && <span className="text-muted-foreground">{hint}</span>}
  </span>
);

export function OptionSelect({ id, label, value, options, onChange }: OptionSelectProps) {
  const chosen = options.find((option) => option.value === value);

  return (
    <Field id={id} label={label}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full">
          {/* Given here, it is there from the first moment. Alone it stays empty until the page is ready. */}
          <SelectValue>{chosen && <OptionText {...chosen} />}</SelectValue>
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-80">
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              <OptionText {...option} />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
