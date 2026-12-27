// Writes what the website says about public/Voice-TTS.exe into src/lib/computer/helperFile.json:
// its version, size, SHA-256 and who signed it. Windows itself judges the signature.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const PROGRAM = path.resolve(here, "../public/Voice-TTS.exe");
const DESCRIPTION = path.resolve(here, "../src/lib/computer/helperFile.json");

// The file goes in as a variable, so no name can become part of the command.
export const askPowerShell = (script, variables) =>
  execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script], { env: { ...process.env, ...variables }, encoding: "utf8" }).trim();

// Null for a file without a signature that Windows trusts.
export const readSigner = (file) =>
  askPowerShell(
    `$signature = Get-AuthenticodeSignature -LiteralPath $env:PROGRAM_FILE
     if ($signature.Status -eq 'Valid') { $signature.SignerCertificate.GetNameInfo('SimpleName', $false) }`,
    { PROGRAM_FILE: file },
  ) || null;

export const describeProgram = () => {
  const program = readFileSync(PROGRAM);
  const description = {
    version: askPowerShell("(Get-Item -LiteralPath $env:PROGRAM_FILE).VersionInfo.FileVersion", { PROGRAM_FILE: PROGRAM }),
    bytes: program.length,
    sha256: createHash("sha256").update(program).digest("hex"),
    signedBy: readSigner(PROGRAM),
  };
  writeFileSync(DESCRIPTION, `${JSON.stringify(description, null, 2)}\n`);
  return description;
};

// node helper/describe.mjs [--signed]
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const description = describeProgram();
  console.log(description);
  if (process.argv.includes("--signed") && !description.signedBy) {
    console.error("Windows does not trust a signature on this file.");
    process.exit(1);
  }
}
