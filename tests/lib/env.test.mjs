import { test, expect } from "@jest/globals";
import method from "../../src/lib/env.mjs";
test("returns an environment value when the variable is set", () => {
  process.env.ELIWARE_TEST_ENV = "configured";
  expect(method("ELIWARE_TEST_ENV", "fallback")).toBe("configured");
  delete process.env.ELIWARE_TEST_ENV;
});

test("uses the fallback for missing and empty environment values", () => {
  delete process.env.ELIWARE_TEST_ENV;
  expect(method("ELIWARE_TEST_ENV", "fallback")).toBe("fallback");
  process.env.ELIWARE_TEST_ENV = "";
  expect(method("ELIWARE_TEST_ENV", "fallback")).toBe("");
  delete process.env.ELIWARE_TEST_ENV;
});

test("uses an empty string when no fallback is provided", () => {
  delete process.env.ELIWARE_TEST_ENV;
  expect(method("ELIWARE_TEST_ENV")).toBe("");
});
