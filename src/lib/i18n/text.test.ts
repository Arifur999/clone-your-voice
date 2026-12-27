import { describe, expect, it } from "vitest";
import { uploadedFile } from "@/lib/uploadedFile";
import { userNameSchema } from "@/lib/userName";
import { z } from "@/lib/zod";
import { bn } from "./bn";
import { firstProblem } from "./firstProblem";
import { TRANSLATORS } from "./text";

const slots = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe("the Bangla dictionary", () => {
  it.each(Object.entries(bn))("%s", (english, bangla) => {
    expect(slots(bangla)).toEqual(slots(english));
    // Names that are the same in both languages are the only ones without Bangla letters.
    if (!["API", "API key", "Base URL", "VoiceStudio"].includes(english)) expect(bangla).toMatch(/[\u0980-\u09ff]/);
    // The digits 0-9 are used in both languages.
    expect(bangla).not.toMatch(/[\u09e6-\u09ef]/);
  });
});

describe("t", () => {
  it("fills in names and numbers in both languages", () => {
    expect(TRANSLATORS.en("Delete {name}?", { name: "Rahim" })).toBe("Delete Rahim?");
    expect(TRANSLATORS.bn("Delete {name}?", { name: "Rahim" })).toBe("Rahim মুছবেন?");
    expect(TRANSLATORS.en("{count} characters", { count: 12_345 })).toBe("12,345 characters");
  });

  it("translates a reason inside a message too", () => {
    const text = { key: "Only the sound could be made. {reason}", values: { reason: { text: "That file is empty." } } } as const;
    expect(TRANSLATORS.en(text)).toBe("Only the sound could be made. That file is empty.");
    expect(TRANSLATORS.bn(text)).toBe("শুধু শব্দটুকু বানানো গেছে। ফাইলটি খালি।");
  });

  it("leaves braces in somebody's own text alone", () => {
    expect(TRANSLATORS.en("Welcome, {name}", { name: "{name}" })).toBe("Welcome, {name}");
  });
});

describe("firstProblem", () => {
  const problemOf = (schema: z.ZodType, value: unknown) => {
    const { error } = schema.safeParse(value);
    return error && TRANSLATORS.en(firstProblem(error));
  };

  it("fills in the limit of the check that failed", () => {
    expect(problemOf(userNameSchema, "a".repeat(61))).toBe("Keep the name under 60 characters.");
    expect(problemOf(uploadedFile(1024 * 1024), new File([new Uint8Array(1024 * 1024 + 1)], "a.mp3"))).toBe("Keep the file under 1 MB.");
  });

  it("never shows a message that is not in the dictionary", () => {
    expect(problemOf(z.uuid(), "x")).toBe("Check the form and try again.");
  });
});
