import { expect, test } from "@jest/globals";
import createBundleManifest from "../../../src/conductor/workflow/bundle-manifest.mjs";

test("keeps bundle identity and file hashes in the manifest", () => {
  expect(
    createBundleManifest({
      request_id: "request",
      lane: "rpm",
      source_commit: "a",
      workflow_revision: "b",
      conductor_revision: "c",
      builder_image: "image",
      run_id: "1",
      attempt: 2,
      files: [{ name: "pkg.rpm", sha256: "hash", data: "ignored" }],
    }),
  ).toEqual({
    request_id: "request",
    lane: "rpm",
    source_commit: "a",
    workflow_revision: "b",
    conductor_revision: "c",
    builder_image: "image",
    run_id: "1",
    attempt: 2,
    files: [{ name: "pkg.rpm", sha256: "hash" }],
  });
});
