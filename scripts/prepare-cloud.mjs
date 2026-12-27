// Runs on Vercel before `next build` (see vercel.json): makes the database table, adds ffmpeg,
// which Vercel does not have, and checks the Windows app that the website offers.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmod, copyFile, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

// A build of the last day of a month, because those stay online for two years. Take the new
// checksum from the release page when you change it.
const FFMPEG = {
  url: "https://github.com/BtbN/FFmpeg-Builds/releases/download/autobuild-2026-11-30-12-45/ffmpeg-n9.1-7-gb19b76de55-linux64-gpl-shared-9.1.tar.xz",
  sha256: "85073619134aceab23f39b27e60fc7fed27a59e15b40ad12555b172bf4b595a5",
};
const TARGET = path.resolve("ffmpeg");

const prepareDatabase = async () => {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. Connect the database to this Vercel project.");
  await neon(process.env.DATABASE_URL).query(await readFile("scripts/documents.sql", "utf8"));
  console.log("Database ready");
};

const addFfmpeg = async () => {
  const response = await fetch(FFMPEG.url);
  if (!response.ok) throw new Error(`ffmpeg could not be downloaded: ${response.status}`);
  const archive = Buffer.from(await response.arrayBuffer());
  const sha256 = createHash("sha256").update(archive).digest("hex");
  if (sha256 !== FFMPEG.sha256) throw new Error(`ffmpeg has the wrong checksum: ${sha256}`);

  const folder = await mkdtemp(path.join(tmpdir(), "ffmpeg-"));
  await writeFile(path.join(folder, "ffmpeg.tar.xz"), archive);
  execFileSync("tar", ["-xJf", "ffmpeg.tar.xz", "--strip-components=1"], { cwd: folder });

  await rm(TARGET, { recursive: true, force: true });
  await mkdir(TARGET);
  // Libraries are looked up by their short name (libavcodec.so.63), which is a link in the
  // archive. Copying turns it into a real file.
  const libraries = (await readdir(path.join(folder, "lib"))).filter((name) => /\.so\.\d+$/.test(name));
  for (const file of ["bin/ffmpeg", "bin/ffprobe", ...libraries.map((name) => `lib/${name}`)]) {
    await copyFile(path.join(folder, file), path.join(TARGET, path.basename(file)));
  }
  await chmod(path.join(TARGET, "ffmpeg"), 0o755);
  await chmod(path.join(TARGET, "ffprobe"), 0o755);
  await rm(folder, { recursive: true, force: true });

  const version = execFileSync(path.join(TARGET, "ffmpeg"), ["-version"], { env: { LD_LIBRARY_PATH: TARGET } }).toString().split("\n")[0];
  const sizes = await Promise.all((await readdir(TARGET)).map(async (name) => (await stat(path.join(TARGET, name))).size));
  console.log(`${version}, ${Math.round(sizes.reduce((sum, size) => sum + size, 0) / 1e6)} MB`);
};

// The website tells people this checksum, so it must never be that of another file.
const checkWindowsApp = async () => {
  const { sha256 } = JSON.parse(await readFile("src/lib/computer/helperFile.json", "utf8"));
  const found = createHash("sha256").update(await readFile("public/Voice-TTS.exe")).digest("hex");
  if (found !== sha256) throw new Error("public/Voice-TTS.exe does not fit src/lib/computer/helperFile.json. Commit both together.");
};

await checkWindowsApp();
await Promise.all([prepareDatabase(), addFfmpeg()]);
