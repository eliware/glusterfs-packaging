import { test, expect } from "@jest/globals";
import method from "../../src/serialization/date-stamp.mjs";
test("formats an ISO date with dotted separators", () => {
  expect(method("2026-11-27T12:30:45.123Z")).toBe("2026.11.27");
});

test("uses the current date when the input is omitted", () => {
  expect(method()).toMatch(/^\d{4}\.\d{2}\.\d{2}$/);
});
