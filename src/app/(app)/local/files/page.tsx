import { redirect } from "next/navigation";
import { FilesStep } from "@/components/modules/Local/FilesStep";
import { LinkFirst } from "@/components/modules/Local/LinkFirst";
import { SetupPage } from "@/components/modules/Local/SetupPage";
import { pageTitle } from "@/lib/i18n/server";

export const generateMetadata = pageTitle("Files on your computer");

export default function FilesPage() {
  return (
    <SetupPage step="files">
      {(setup) => {
        // The app already runs on that computer, where every file can be picked directly.
        if (setup.kind === "own") redirect("/local");
        return setup.kind === "linked" ? <FilesStep computer={setup.computer} /> : <LinkFirst />;
      }}
    </SetupPage>
  );
}
