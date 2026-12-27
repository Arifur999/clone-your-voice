import { expect, test } from "vitest";
import { toNextPage } from "./nextPage";

test.each(["/dubbing", "/local/model", "/edit/3f1c0c9e-6b1f-4a53-9c1d-0a2b3c4d5e6f"])("goes on to %s after signing in", (page) => {
  expect(toNextPage(page)).toBe(page);
});

test.each(["", null, undefined, "//example.com", "/\\example.com", "https://example.com", "/%2f/example.com", "/..//example.com", "/a\n", "javascript:alert(1)"])(
  "never leaves the app for %j",
  (value) => expect(toNextPage(value)).toBe("/"),
);
