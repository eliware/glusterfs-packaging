import { test, expect, jest } from "@jest/globals";
import completeLaneImage from "../../../../src/conductor/complete/lane/image.mjs";
import createImageBuildRecord from "../../../../test-fixtures/image-build-record.mjs";
import createImageLabelProof from "../../../../test-fixtures/image-label-proof.mjs";
const commit = "a".repeat(40);
const requestId = "1234567890124";
const digest = `sha256:${"a".repeat(64)}`;
const packagingCommit = "c".repeat(40);
const buildFor = (overrides = {}) =>
  createImageBuildRecord({
    lane: { id: "lane1", format: "deb", sourceCommit: commit },
    distribution: "debian",
    result: {
      image: "ghcr.io/eliware/debian12-gluster:11.2",
      digest,
      version: "11.2",
      request_id: requestId,
      attempt: 1,
      base_image: "base",
      base_image_digest: `sha256:${"d".repeat(64)}`,
      package_candidate: "p1",
      package_provenance: "package-prov",
      source_ref: "main",
      source_commit: commit,
      packaging_commit: packagingCommit,
      deb_repo_url: "https://repo/deb",
      rpm_repo_url: "",
      rpm_metadata_sha256: "",
    },
    changes: overrides,
  });
const setup = (overrides = {}) => ({
  lane: { id: "lane1", format: "deb", sourceCommit: commit },
  runId: "run-1",
  distribution: "debian",
  expectedImage: "ghcr.io/eliware/debian12-gluster:11.2",
  expectedBaseImage: "base",
  expectedBaseImageDigest: `sha256:${"d".repeat(64)}`,
  fields: {
    image_tag: "ghcr.io/eliware/debian12-gluster:11.2",
    version: "11.2",
    package_candidate: "p1",
    package_provenance: "package-prov",
    base_image: "base",
    base_image_digest: `sha256:${"d".repeat(64)}`,
    source_ref: "main",
    source_commit: commit,
    packaging_commit: packagingCommit,
  },
  imageResultFile: "/work/result.json",
  packageProvenanceUrl: "package-prov",
  publishedCandidate: "p1",
  skipPublication: false,
  readFile: async () => {
    const digest = `sha256:${"a".repeat(64)}`;
    const identity = {
      run_id: "run-1",
      lane: "lane1",
      request_id: requestId,
      attempt: 1,
      distribution: "debian",
      stage: "smoke-3",
      source_commit: commit,
      candidate_digest: digest,
    };
    const labelProof = createImageLabelProof({ digest, commit, packagingCommit });
    return JSON.stringify({
      image: "ghcr.io/eliware/debian12-gluster:11.2",
      digest,
      run_id: "run-1",
      request_id: requestId,
      attempt: 1,
      container_validation: {
        status: "passed",
        run_id: "run-1",
        checks: {
          install: { status: "passed" },
          cli_available: { status: "passed" },
          volume_create_mount: { status: "passed" },
          file_lifecycle: { status: "passed" },
          volume_unmount_delete: { status: "passed" },
          service_shutdown: { status: "passed" },
          image_labels: labelProof,
        },
        distributions: [{ id: "debian-bookworm", container_core: { status: "passed" } }],
        smoke_job_result: {
          ...identity,
          checks: { image_labels: labelProof },
        },
        smoke_identity: identity,
      },
      source_commit: commit,
      source_ref: "main",
      packaging_commit: packagingCommit,
      distribution: "debian",
      package_candidate: "p1",
      base_image: "base",
      base_image_digest: `sha256:${"d".repeat(64)}`,
      version: "11.2",
      package_provenance: "package-prov",
      rpm_repo_url: "",
      deb_repo_url: "https://repo/deb",
      rpm_metadata_sha256: "",
      build: buildFor(),
    });
  },
  assertValidationRecord: jest.fn(),
  markPublicationVerified: jest.fn((value) => ({ ...value, verified: true })),
  writeImageProvenance: jest.fn(async () => "image-prov"),
  recordImage: jest.fn(async () => {}),
  baseKey: "base",
  rm: jest.fn(async () => {}),
  ...overrides,
});
test("validates and publishes a completed image", async () => {
  const input = setup();
  const result = await completeLaneImage(input);
  expect(result).toMatchObject({
    imageResult: { provenance: "image-prov", container_validation: { verified: true } },
    imageCheckpoint: { status: "published", base_image: "base" },
  });
  expect(input.assertValidationRecord).toHaveBeenCalled();
  expect(input.recordImage).toHaveBeenCalledWith(
    expect.any(Object),
    "debian",
    "image-prov",
    "base",
    "package-prov",
  );
});
test("skips publication when configured", async () => {
  const input = setup({ skipPublication: true });
  const result = await completeLaneImage(input);
  expect(result.imageResult.provenance).toBe("");
  expect(result.imageCheckpoint.status).toBe("not-published");
  expect(input.writeImageProvenance).not.toHaveBeenCalled();
  expect(input.recordImage).not.toHaveBeenCalled();
  expect(input.markPublicationVerified).not.toHaveBeenCalled();
  expect(result.imageResult.container_validation).toMatchObject({
    status: "passed",
    smoke_identity: expect.objectContaining({ lane: "lane1", distribution: "debian" }),
  });
});
test("rejects a missing immutable digest when publication is skipped", async () => {
  const input = setup({
    skipPublication: true,
    readFile: async () => {
      const value = JSON.parse(await setup().readFile("/work/result.json"));
      value.digest = "local";
      return JSON.stringify(value);
    },
  });
  await expect(completeLaneImage(input)).rejects.toThrow("invalid immutable digest");
});
test("completes a reconciled image without reading a result file", async () => {
  const imageResult = JSON.parse(await setup().readFile("/work/result.json", "utf8"));
  imageResult.build = buildFor();
  imageResult.image_export_file = "/work/image.oci.tar";
  imageResult.build_proof_dir = "/work/proof";
  imageResult.build_log = "/work/image.log";
  const recoveryIdentity = {
    run_id: imageResult.run_id,
    request_id: imageResult.request_id,
    attempt: imageResult.attempt,
    build_request_id: imageResult.build.request_id,
    build_attempt: imageResult.build.attempt,
  };
  const input = setup({
    recoveredImageResult: imageResult,
    recoveryIdentity,
    readFile: jest.fn(),
    rm: jest.fn(),
  });
  const result = await completeLaneImage(input);
  expect(result.imageCheckpoint.status).toBe("published");
  expect(input.readFile).not.toHaveBeenCalled();
  expect(input.recordImage).toHaveBeenCalled();
});
test("requires a durable checkpoint identity for BuildKit recovery", async () => {
  const imageResult = JSON.parse(await setup().readFile("/work/result.json", "utf8"));
  imageResult.build = buildFor({ provider: "missing" });
  const input = setup({ recoveredImageResult: imageResult });
  await expect(completeLaneImage(input)).rejects.toThrow("BuildKit record does not match");
  expect(input.writeImageProvenance).not.toHaveBeenCalled();
});
test.each(["request_id", "attempt", "build_request_id", "build_attempt"])(
  "rejects recovered identity when durable %s differs",
  async (field) => {
    const imageResult = JSON.parse(await setup().readFile("/work/result.json", "utf8"));
    imageResult.build = buildFor();
    const recoveryIdentity = {
      request_id: imageResult.request_id,
      attempt: imageResult.attempt,
      build_request_id: imageResult.build.request_id,
      build_attempt: imageResult.build.attempt,
    };
    recoveryIdentity[field] = field.includes("request_id") ? "1234567890125" : 9;
    const input = setup({ recoveredImageResult: imageResult, recoveryIdentity });
    await expect(completeLaneImage(input)).rejects.toThrow("does not match its checkpoint");
    expect(input.writeImageProvenance).not.toHaveBeenCalled();
    expect(input.recordImage).not.toHaveBeenCalled();
  },
);
test("removes verified temporary image inputs after provenance is published", async () => {
  const result = JSON.parse(await setup().readFile("/work/result.json", "utf8"));
  result.build = buildFor();
  result.image_export_file = "/work/image.oci.tar";
  result.build_proof_dir = "/work/image-proofs/123";
  result.build_log = "/work/image.log";
  const rm = jest.fn(async () => {});
  const input = setup({ readFile: async () => JSON.stringify(result), rm });
  await completeLaneImage(input);
  expect(rm).toHaveBeenNthCalledWith(1, "/work/image.oci.tar", { force: true });
  expect(rm).toHaveBeenNthCalledWith(2, "/work/image-proofs/123", {
    recursive: true,
    force: true,
  });
  expect(rm).toHaveBeenNthCalledWith(3, "/work/image.log", { force: true });
});
test("rejects image results without container validation", async () => {
  await expect(
    completeLaneImage(setup({ readFile: async () => JSON.stringify({ image: "repo:tag" }) })),
  ).rejects.toThrow("no container validation");
});
test.each(["smoke_job_result", "smoke_identity"])(
  "rejects recovered image proof with mismatched %s",
  async (proofField) => {
    for (const identityField of [
      "run_id",
      "lane",
      "request_id",
      "attempt",
      "distribution",
      "stage",
      "source_commit",
      "candidate_digest",
    ]) {
      const result = JSON.parse(await setup().readFile("/work/result.json", "utf8"));
      result.container_validation[proofField][identityField] =
        identityField === "attempt" ? 9 : "mismatched";
      const input = setup({ readFile: async () => JSON.stringify(result) });
      await expect(completeLaneImage(input)).rejects.toThrow("identity does not match");
      expect(input.writeImageProvenance).not.toHaveBeenCalled();
      expect(input.recordImage).not.toHaveBeenCalled();
    }
  },
);
test.each(["run_id", "distribution", "image_labels.digest"])(
  "rejects recovered outer validation mismatch in %s",
  async (field) => {
    const result = JSON.parse(await setup().readFile("/work/result.json", "utf8"));
    if (field === "run_id") result.container_validation.run_id = "other-run";
    if (field === "distribution") result.container_validation.distributions[0].id = "ubuntu-noble";
    if (field === "image_labels.digest")
      result.container_validation.checks.image_labels.digest = `sha256:${"d".repeat(64)}`;
    const input = setup({ readFile: async () => JSON.stringify(result) });
    await expect(completeLaneImage(input)).rejects.toThrow();
    expect(input.writeImageProvenance).not.toHaveBeenCalled();
    expect(input.recordImage).not.toHaveBeenCalled();
  },
);
test("rejects an image result with mismatched lane inputs before publication", async () => {
  const input = setup({
    readFile: async () =>
      JSON.stringify({
        image: "ghcr.io/eliware/debian12-gluster:wrong",
        digest: `sha256:${"a".repeat(64)}`,
        container_validation: { status: "passed" },
      }),
  });
  await expect(completeLaneImage(input)).rejects.toThrow(
    "image result image does not match the lane",
  );
  expect(input.writeImageProvenance).not.toHaveBeenCalled();
});
test("rejects an invalid published image digest", async () => {
  const input = setup({
    readFile: async () =>
      JSON.stringify({
        image: "ghcr.io/eliware/debian12-gluster:11.2",
        digest: "sha256:short",
        container_validation: { status: "passed" },
        source_commit: commit,
        packaging_commit: packagingCommit,
        distribution: "debian",
        package_candidate: "p1",
        base_image: "base",
        base_image_digest: `sha256:${"d".repeat(64)}`,
      }),
  });
  await expect(completeLaneImage(input)).rejects.toThrow("invalid immutable digest");
  expect(input.writeImageProvenance).not.toHaveBeenCalled();
});
test("rejects a missing published image digest", async () => {
  const result = JSON.parse(await setup().readFile("/work/result.json", "utf8"));
  delete result.digest;
  const input = setup({ readFile: async () => JSON.stringify(result) });
  await expect(completeLaneImage(input)).rejects.toThrow("invalid immutable digest");
  expect(input.writeImageProvenance).not.toHaveBeenCalled();
});
