// Puts a digital signature on public/Voice-TTS.exe with a code signing certificate that this
// Windows account has: npm run sign:helper [thumbprint]. See SIGNING.md.
import { readFileSync, writeFileSync } from "node:fs";
import { askPowerShell, describeProgram, PROGRAM } from "./describe.mjs";

const stop = (reason) => {
  console.error(reason);
  process.exit(1);
};

const listed = askPowerShell(
  `Get-ChildItem Cert:\\CurrentUser\\My -CodeSigningCert | Where-Object { $_.HasPrivateKey -and $_.NotAfter -gt (Get-Date) } |
     ForEach-Object { $_.Thumbprint + ' ' + $_.GetNameInfo('SimpleName', $false) }`,
);
const certificates = listed.split(/\r?\n/).filter(Boolean);
const wanted = process.argv[2]?.toUpperCase();
const [certificate, ...others] = wanted ? certificates.filter((line) => line.startsWith(`${wanted} `)) : certificates;
if (!certificate) stop(wanted ? `This Windows account has no code signing certificate ${wanted}.` : "This Windows account has no code signing certificate. SIGNING.md says how to get one.");
if (others.length > 0) stop(`There are several certificates. Name one: npm run sign:helper <thumbprint>\n${certificates.join("\n")}`);

const unsigned = readFileSync(PROGRAM);
// The time stamp keeps the signature good after the certificate has ended.
const answer = askPowerShell(
  `$certificate = Get-Item -LiteralPath ('Cert:\\CurrentUser\\My\\' + $env:THUMBPRINT)
   $signature = Set-AuthenticodeSignature -LiteralPath $env:PROGRAM_FILE -Certificate $certificate -HashAlgorithm SHA256 -IncludeChain NotRoot -TimestampServer 'http://timestamp.digicert.com'
   if ($signature.Status -ne 'Valid') { $signature.StatusMessage } elseif (-not $signature.TimeStamperCertificate) { 'The time stamp is missing. Check the internet and try again.' }`,
  { THUMBPRINT: certificate.split(" ")[0], PROGRAM_FILE: PROGRAM },
);
if (answer) {
  writeFileSync(PROGRAM, unsigned);
  stop(`Not signed, the file is as it was. Windows says: ${answer}`);
}
const { signedBy, sha256 } = describeProgram();
console.log(`Signed by ${signedBy}\nSHA-256 ${sha256}`);
