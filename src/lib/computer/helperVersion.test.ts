import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { HELPER_FILE, HELPER_VERSION, isOldHelper } from "./helperVersion";

it("offers the version that was built", () => {
  expect(readFileSync("helper/App.cs", "utf8")).toContain(`[assembly: AssemblyVersion("${HELPER_VERSION}")]`);
  // Windows writes the version into the file in two bytes for each letter.
  const program = readFileSync(path.join("public", HELPER_FILE));
  expect(program.includes(Buffer.from(`FileVersion\0\0${HELPER_VERSION}`, "utf16le"))).toBe(true);
});

it("only calls an app old that is older than this website", () => {
  expect([null, "1.0.0.0", "0.9.9.9", HELPER_VERSION, "1.1.0.1", "2.0.0.0"].map(isOldHelper)).toEqual([true, true, true, false, false, false]);
});
