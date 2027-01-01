import { test, expect } from "@jest/globals";
import method from "../../../src/publication/paths/file.mjs";

test("resolves metadata under the repository root", () => {
  expect(method("/repo", "/metadata/runs/run/provenance.json")).toBe(
    "/repo/metadata/runs/run/provenance.json",
  );
});
