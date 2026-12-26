"use client";

import { Field } from "@/components/shared/Field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface OptionSelectProps {
  id: string;
  label: string;
  value: string;
  options: { value: string; label: string; hint?: string }[];
  onChange: (value: string) => void;
}

export function OptionSelect({ id, label, value, options, onChange }: OptionSelectProps) {
  return (
    <Field id={id} label={label}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper" className="max-h-80">
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label} {option.hint && <span className="text-muted-foreground">{option.hint}</span>}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
