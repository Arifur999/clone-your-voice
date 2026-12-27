import { redirect } from "next/navigation";
import { HelperUpdate } from "@/components/modules/Local/HelperUpdate";
import { LinkStep } from "@/components/modules/Local/LinkStep";
import { SetupPage } from "@/components/modules/Local/SetupPage";
import { pageTitle } from "@/lib/i18n/server";
import { IS_CLOUD } from "@/lib/limits";

export const generateMetadata = pageTitle("Link your computer");

export default function LinkPage() {
  return (
    <SetupPage step="link">
      {(setup) => {
        // The app already runs on it.
        if (setup.kind === "own") redirect("/local");
        if (setup.kind === "linked") return setup.computer.hasOldHelper && <HelperUpdate />;
        return (
          <LinkStep
            reason={
              IS_CLOUD
                ? "The app that connects a computer only exists for Windows so far. On this one, the models work when the website itself runs next to VoiceStudio."
                : "Only the owner of this app can use the models of the computer it runs on. On your own computer, run the app yourself."
            }
          />
        );
      }}
    </SetupPage>
  );
}
