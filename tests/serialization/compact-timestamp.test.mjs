import { test, expect } from "@jest/globals";
import method from "../../src/serialization/compact-timestamp.mjs";
test("compacts a timestamp into digits", () => {
  expect(method("2026-11-27T12:30:45.123Z")).toBe("20261127123045123");
});

test("uses the current time when the input is omitted", () => {
  expect(method()).toMatch(/^\d{17}$/);
});
