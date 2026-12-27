// Makes public/Voice-TTS.exe out of the C# files here, with the compiler that is part of every
// Windows. Run it on Windows after changing something here: npm run build:helper
//
// helper/webview2 is Microsoft's part that shows a website in a window, version 1.0.4402.50 of
// nuget.org/packages/Microsoft.Web.WebView2 (its licence is next to it). It goes into the file.
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describeProgram, PROGRAM } from "./describe.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const compiler = path.join(process.env.SystemRoot ?? "C:/Windows", "Microsoft.NET/Framework64/v4.0.30319/csc.exe");
const webview = path.join(here, "webview2");
const parts = readdirSync(webview).filter((file) => file.endsWith(".dll"));
const libraries = ["System", "System.Core", "System.Drawing", "System.Net.Http", "System.Security", "System.Web.Extensions", "System.Windows.Forms"];

execFileSync(
  compiler,
  [
    "/nologo",
    "/target:winexe",
    "/platform:anycpu",
    "/optimize+",
    "/warnaserror+",
    "/codepage:65001",
    `/out:${PROGRAM}`,
    `/win32icon:${path.join(here, "app.ico")}`,
    `/win32manifest:${path.join(here, "app.manifest")}`,
    ...libraries.map((name) => `/reference:${name}.dll`),
    ...parts.map((file) => `/resource:${path.join(webview, file)},${file}`),
    ...parts.filter((file) => file.startsWith("Microsoft.")).map((file) => `/reference:${path.join(webview, file)}`),
    ...readdirSync(here).filter((file) => file.endsWith(".cs")).map((file) => path.join(here, file)),
  ],
  { stdio: "inherit" },
);
const { version } = describeProgram();
console.log(`Made ${path.relative(process.cwd(), PROGRAM)}, version ${version}, without a signature`);
