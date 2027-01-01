import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/attach-checkpoint.mjs";

test("exposes the published package checkpoint attachment method", () =>
  expect(typeof method).toBe("function"));

test("attaches a reused published package record to the active checkpoint", () => {
  const checkpoint = {
    status: "published",
    package_candidate: {
      status: "publication-ready",
    },
  };
  const packageRecord = {
    status: "published",
    candidate_id: "ubuntu-rolling-2026.08.19-commit",
    published_root: "/repository/ubuntu/noble/amd64/previews/ubuntu-rolling-2026.08.19-commit",
    provenance: "/metadata/runs/old/package/provenance.json",
  };
  expect(method(checkpoint, packageRecord)).toEqual({
    status: "published",
    package_candidate: {
      status: "publication-ready",
    },
    package: packageRecord,
  });
});
