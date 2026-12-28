import { expect, test } from "@jest/globals";
import createImageProvenanceRecord from "../../../../src/conductor/write/image/provenance-record.mjs";

test("creates an image provenance record with optional workflow details", () => {
  expect(
    createImageProvenanceRecord({
      lane: { id: "lane", channel: "stable", version: "1", sourceRef: "main", sourceCommit: "abc" },
      imageResult: {
        image: "repo:tag",
        digest: "sha256:image",
        deb_repo_url: "https://repo/deb",
        run_id: 42,
        build_log: "/build.log",
      },
      distribution: "debian",
      packageProvenanceUrl: "https://repo/provenance.json",
      runId: "run-1",
    }),
  ).toEqual({
    kind: "image",
    run_id: "run-1",
    lane: "lane",
    channel: "stable",
    version: "1",
    distribution: "debian",
    image: "repo:tag",
    digest: "sha256:image",
    package_provenance: "https://repo/provenance.json",
    package_repository: "https://repo/deb",
    package_metadata_sha256: null,
    source: { ref: "main", commit: "abc" },
    packaging_commit: null,
    base_image: null,
    base_image_digest: null,
    workflow: null,
    workflow_run_id: 42,
    workflow_url: "https://github.com/eliware/glusterfs-packaging/actions/runs/42",
  });
});

test("writes direct image proof without Actions workflow fields", () => {
  const record = createImageProvenanceRecord({
    lane: { id: "lane", channel: "stable", version: "1", sourceRef: "main", sourceCommit: "abc" },
    imageResult: {
      image: "repo:tag",
      digest: `sha256:${"a".repeat(64)}`,
      run_id: "conductor-run",
      build: { schema: 1, provider: "buildkit", request_id: "1234567890124" },
    },
    distribution: "debian",
    packageProvenanceUrl: "https://repo/provenance.json",
    runId: "conductor-run",
  });
  expect(record.build).toMatchObject({ schema: 1, provider: "buildkit" });
  expect(record).not.toHaveProperty("workflow");
  expect(record).not.toHaveProperty("workflow_run_id");
  expect(record).not.toHaveProperty("workflow_url");
});
