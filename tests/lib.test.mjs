import { test, expect } from "@jest/globals";
import { env, required } from "../src/lib.mjs";

test("env returns the configured value and falls back when it is absent", () => {
  const key = "GLUSTER_TEST_ENV_VALUE";
  const previous = process.env[key];
  process.env[key] = "configured";
  try {
    expect(env(key, "fallback")).toBe("configured");
    delete process.env[key];
    expect(env(key, "fallback")).toBe("fallback");
  } finally {
    if (previous === undefined) delete process.env[key];
    else process.env[key] = previous;
  }
});

test("required returns a value and rejects a missing value", () => {
  expect(required("present", "missing value")).toBe("present");
  expect(() => required("", "missing value")).toThrow("missing value");
});
