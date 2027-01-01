import { test, expect } from "@jest/globals";
import { execFileAsync, repoRoot } from "../../src/lib/values.mjs";
test("provides shared process helpers", () => {
  expect(typeof execFileAsync).toBe("function");
  expect(repoRoot).toContain("glusterfs-packaging");
});
