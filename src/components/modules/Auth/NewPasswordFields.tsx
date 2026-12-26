import { Field } from "@/components/shared/Field";
import { useT } from "@/components/shared/Language";
import { Input } from "@/components/ui/input";

export function NewPasswordFields() {
  const t = useT();
  return (
    <>
      <Field id="password" label={t("Password")} hint={t("At least {count} characters.", { count: 8 })}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field id="repeated" label={t("Repeat the password")}>
        <Input id="repeated" name="repeated" type="password" autoComplete="new-password" required />
      </Field>
    </>
  );
}
