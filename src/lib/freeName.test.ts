import { expect, it } from "vitest";
import { freeName } from "./freeName";

it("counts on when the name is taken", () => {
  expect(freeName("My voice", ["Rahim"])).toBe("My voice");
  expect(freeName("My voice", ["My voice"])).toBe("My voice 2");
  expect(freeName("My voice", ["My voice 2", "My voice", "My voice 4"])).toBe("My voice 3");
});
