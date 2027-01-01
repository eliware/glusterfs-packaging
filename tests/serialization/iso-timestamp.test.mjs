import { test, expect } from "@jest/globals";
import method from "../../src/serialization/iso-timestamp.mjs";
test("exposes the ISO timestamp method", () => expect(typeof method).toBe("function"));
test("formats the current time in UTC", () => {
  expect(method()).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
});

test("formats an explicit UTC instant", () => {
  expect(method(new Date("2026-08-18T01:02:03.456Z"))).toBe("2026-08-18T01:02:03Z");
});
