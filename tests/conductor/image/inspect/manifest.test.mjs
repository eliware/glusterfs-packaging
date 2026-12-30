import { expect, test } from "@jest/globals";
import manifest from "../../../../src/conductor/image/inspect/manifest.mjs";
test("requires a single Linux amd64 digest", () => {
  const digest = "sha256:" + "a".repeat(64);
  expect(manifest(digest + " linux/amd64")).toEqual({ digest, platform: "linux/amd64" });
  expect(() => manifest(digest + " linux/arm64")).toThrow("platform");
  expect(() => manifest("")).toThrow("digest");
});
