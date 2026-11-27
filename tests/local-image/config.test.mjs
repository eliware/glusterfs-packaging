import { test, expect } from "@jest/globals";
import required from "../../src/local-image/config.mjs";

test("returns a configured required value", () => {
  expect(required("image", "ghcr.io/example/image:tag")).toBe("ghcr.io/example/image:tag");
});

test("reports a missing required value by name", () => {
  expect(() => required("image", "")).toThrow("image is required");
});
