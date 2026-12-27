import { T } from "@/components/shared/Language";
import { Message } from "@/components/shared/Message";

// Right after linking. The card of the computer brings the page up to date.
export function NoFactsYet() {
  return (
    <Message>
      <T text="The computer has not told yet what is in it. It does as soon as it is on and the app is open there. Then the models appear here." />
    </Message>
  );
}
