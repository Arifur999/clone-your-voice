import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { HELPER, HELPER_FILE, isOldHelper } from "./helperVersion";

const program = readFileSync(path.join("public", HELPER_FILE));

it("offers the version that was built", () => {
  expect(readFileSync("helper/App.cs", "utf8")).toContain(`[assembly: AssemblyVersion("${HELPER.version}")]`);
  // Windows writes the version into the file in two bytes for each letter.
  expect(program.includes(Buffer.from(`FileVersion\0\0${HELPER.version}`, "utf16le"))).toBe(true);
});

it("tells the truth about the file it offers", () => {
  expect(HELPER.bytes).toBe(program.length);
  expect(HELPER.sha256).toBe(createHash("sha256").update(program).digest("hex"));

  // The fifth entry in the list of a 32-bit Windows program is its signature: where and how long.
  const header = program.readUInt32LE(0x3c) + 24;
  expect(program.readUInt16LE(header)).toBe(0x10b);
  const signatureLength = program.readUInt32LE(header + 96 + 4 * 8 + 4);
  expect(signatureLength > 0).toBe(HELPER.signedBy !== null);
});

it("only calls an app old that is older than this website", () => {
  expect([null, "1.1.0.0", "0.9.9.9", HELPER.version, "1.2.0.1", "2.0.0.0"].map(isOldHelper)).toEqual([true, true, true, false, false, false]);
});
