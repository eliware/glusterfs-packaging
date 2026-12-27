import { test, expect } from "@jest/globals";
import method from "../../../src/image/identifiers/rolling-tags.mjs";
import { default as rollingImageTags } from "../../../src/image/identifiers/rolling-tags.mjs";

test("exports rolling tag generation through the public identifiers module", () =>
  expect(rollingImageTags).toBe(method));

test("rolling tags include date, source commit, and CentOS base identity", () => {
  const tags = rollingImageTags("2026.08.15", "abcdef1234567890", "sha256:b7f85bb8");
  expect(tags.exact).toBe("2026.08.15-abcdef123456-cs10-b7f85bb8");
});
