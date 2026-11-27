import { test, expect, jest } from "@jest/globals";
import createImageWorkflowFields from "../../../src/conductor/image/workflow-fields.mjs";

const args = (format) => ({
  lane: { format, channel: "stable", version: "11.2", sourceRef: "main", sourceCommit: "abc" },
  distribution: "debian",
  image: "ghcr.io/repo:11.2",
  imageCandidateId: "c1",
  rpmRepoUrl: "rpm-url",
  publishedRpmMetadataSha256: "sha256:metadata",
  packageProvenanceUrl: "prov",
  publishedCandidate: "package-c1",
  debRepository: "deb-url",
  skipPublication: false,
  baseKey: "base",
  baseImages: { base: "base:tag" },
  baseImageDigests: { base: "sha256:base" },
  workspaceRoot: "/work",
  run: jest.fn(async () => ({ stdout: "commit\n" })),
  repoRoot: "/repo",
});

test("builds RPM workflow inputs and stable aliases", async () => {
  expect(await createImageWorkflowFields(args("rpm"))).toMatchObject({
    rpm_repo_url: "rpm-url",
    rpm_metadata_sha256: "sha256:metadata",
    image_aliases: "11.2",
    packaging_commit: "commit",
  });
});

test("builds DEB workflow inputs and preview tags", async () => {
  const input = args("deb");
  input.lane.channel = "preview";
  expect(await createImageWorkflowFields(input)).toMatchObject({
    deb_repo_url: "deb-url",
    channel: "preview",
  });
  input.skipPublication = true;
  expect(
    await createImageWorkflowFields({ ...input, lane: { ...input.lane, format: "rpm" } }),
  ).toMatchObject({ rpm_metadata_sha256: "mock", image_aliases: "" });
});
