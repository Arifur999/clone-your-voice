"use client";

import { useT } from "@/components/shared/Language";
import { HELPER, HELPER_FILE } from "@/lib/computer/helperVersion";
import { SOURCE_URL } from "@/lib/welcome";
import { APP_MEGABYTES, DownloadButton } from "./DownloadButton";

const SIGNPATH = "SignPath Foundation";
const FILE_NAME = HELPER_FILE.slice(1);

// Who made the file, and how somebody can check that for themselves.
export function AboutTheApp() {
  const t = useT();

  return (
    <div className="space-y-6">
      <p>{t("It shows this same panel in a window of its own, and lets your computer make the voices. It is only installed for your own Windows account, and you remove it like any other program.")}</p>
      <DownloadButton />
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-[max-content_minmax(0,1fr)] [&_dt]:text-muted-foreground">
        <dt>{t("For")}</dt>
        <dd>{t("Windows 10 and 11")}</dd>
        <dt>{t("Version")}</dt>
        <dd>{HELPER.version}, {APP_MEGABYTES} MB</dd>
        <dt>{t("Signature")}</dt>
        <dd>{HELPER.signedBy ? t("Signed by {name}", { name: HELPER.signedBy }) : t("Not signed yet")}</dd>
        <dt>{"SHA-256"}</dt>
        <dd className="font-mono text-sm break-all">{HELPER.sha256}</dd>
      </dl>
      <div className="space-y-2">
        <h3 className="font-semibold">{t("When Windows warns you")}</h3>
        <p>{t("Windows does not know this app yet, so it may warn you. Then press More info and Run anyway.")}</p>
        <p>
          {t("Only do that with the file from this website. To be sure, type this in PowerShell, in the folder of the file. It has to show the same SHA-256 as above.")}
        </p>
        <code className="block overflow-x-auto rounded-lg bg-muted px-3 py-2 text-sm">{`Get-FileHash ${FILE_NAME}`}</code>
      </div>
      <div className="space-y-2">
        <h3 className="font-semibold">{t("Code signing policy")}</h3>
        <p>
          {t("The app is made from the public source code, and only the owner of that project may bring out a new version.")}{" "}
          <a href={SOURCE_URL} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-4">
            {t("See the source code on GitHub")}
          </a>
        </p>
        {/* SignPath asks for exactly this sentence, with these links. */}
        {HELPER.signedBy === SIGNPATH && (
          <p lang="en">
            {"Free code signing provided by "}
            <a href="https://about.signpath.io" className="underline underline-offset-4">{"SignPath.io"}</a>
            {", certificate by "}
            <a href="https://signpath.org" className="underline underline-offset-4">{SIGNPATH}</a>
          </p>
        )}
      </div>
    </div>
  );
}
