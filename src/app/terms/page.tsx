import { TermsText } from "@/components/modules/Terms/TermsText";
import { pageTitle } from "@/lib/i18n/server";

export const generateMetadata = pageTitle("Terms and privacy");

// Open to everyone, because people read it before they have an account.
export default function TermsPage() {
  return <TermsText />;
}
