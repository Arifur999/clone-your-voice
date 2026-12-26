import { Field } from "@/components/shared/Field";
import { Input } from "@/components/ui/input";

export function NewPasswordFields() {
  return (
    <>
      <Field id="password" label="Password" hint="At least 8 characters.">
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field id="repeated" label="Repeat the password">
        <Input id="repeated" name="repeated" type="password" autoComplete="new-password" required />
      </Field>
    </>
  );
}
