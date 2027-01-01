import { test, expect } from "@jest/globals";
import method from "../../src/serialization/date-stamp.mjs";
test("uses the current date when the input is omitted", () => {
  expect(method()).toMatch(/^\d{4}\.\d{2}\.\d{2}$/);
});

test("formats an explicit UTC instant", () => {
  expect(method(new Date("2026-08-18T01:02:03.456Z"))).toBe("2026.08.18");
});
