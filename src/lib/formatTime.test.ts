import { expect, it } from "vitest";
import { formatTime } from "./formatTime";

it.each([
  [0, "0:00"],
  [59.97, "0:59"],
  [75.4, "1:15"],
  [900, "15:00"],
])("writes %s seconds as %s", (seconds, text) => {
  expect(formatTime(seconds)).toBe(text);
});
