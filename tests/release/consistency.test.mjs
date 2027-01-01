import { test, expect } from "@jest/globals";
import fn from "../../src/release/consistency.mjs";
test("requires a matching RPM and provenance for each published lane", () => {
  expect(fn({})).toEqual([]);
  const checkpoints = { stable: { status: "published" }, preview: { status: "failed" } };
  expect(fn({ checkpoints, catalog: { packages: [{}] } })).toHaveLength(2);
  checkpoints.stable.package = { candidate_id: "id", provenance: "url" };
  const catalog = { packages: [{ candidate: "id" }] };
  expect(fn({ checkpoints, catalog })).toEqual([]);
  expect(fn({ checkpoints, catalog, provenanceDocuments: {} })).toEqual([
    "stable: missing package provenance document",
  ]);
  expect(fn({ checkpoints, catalog, provenanceDocuments: { url: {} } })).toEqual([]);
});
