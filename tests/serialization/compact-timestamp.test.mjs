import { test, expect } from "@jest/globals";
import method from "../../src/serialization/compact-timestamp.mjs";
test("uses the current time when the input is omitted", () => {
  expect(method()).toMatch(/^\d{17}$/);
});

test("formats an explicit UTC instant", () => {
  expect(method(new Date("2026-08-18T01:02:03.456Z"))).toBe("20260818010203456");
});
