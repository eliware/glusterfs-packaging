import { expect, jest, test } from "@jest/globals";
import completeLaneImage from "../../../../src/conductor/complete/lane/image.mjs";

const commit = "a".repeat(40);
const digest = `sha256:${"b".repeat(64)}`;
const runId = "1234567890123";
const requestId = "1234567890124";
const lane = { id: "lane1", format: "deb", sourceCommit: commit };
const fields = {
  image_tag: "ghcr.io/eliware/debian:27.0.0",
  version: "27.0.0",
  package_candidate: "candidate",
  package_provenance: "package-proof",
  base_image: "debian:12",
  base_image_digest: `sha256:${"c".repeat(64)}`,
};
const identity = {
  run_id: runId,
  lane: lane.id,
  request_id: requestId,
  attempt: 2,
  distribution: "debian",
  stage: "smoke-3",
  source_commit: commit,
  candidate_digest: digest,
};
const makeBuild = (overrides = {}) => ({
  schema: 1,
  provider: "buildkit",
  request_id: requestId,
  attempt: 2,
  lane: lane.id,
  source_commit: commit,
  manifest_digest: digest,
  inputs: {
    format: lane.format,
    distribution: "debian",
    version: fields.version,
    image_tag: fields.image_tag,
    base_image: fields.base_image,
    base_image_digest: fields.base_image_digest,
    package_candidate: fields.package_candidate,
    package_provenance: fields.package_provenance,
    repository_url: "https://repo.invalid/deb",
    repository_metadata_sha256: "",
  },
  ...overrides,
});
const result = (changes = {}) => ({
  ...fields,
  image: fields.image_tag,
  digest,
  run_id: runId,
  request_id: requestId,
  attempt: 2,
  distribution: "debian",
  source_commit: commit,
  deb_repo_url: "https://repo.invalid/deb",
  rpm_repo_url: "",
  rpm_metadata_sha256: "",
  build: makeBuild(),
  container_validation: {
    run_id: runId,
    checks: {
      install: { status: "passed" },
      cli_available: { status: "passed" },
      volume_create_mount: { status: "passed" },
      file_lifecycle: { status: "passed" },
      volume_unmount_delete: { status: "passed" },
      service_shutdown: { status: "passed" },
      image_labels: { status: "passed", digest },
    },
    distributions: [{ id: "debian-bookworm", container_core: { status: "passed" } }],
    smoke_job_result: identity,
    smoke_identity: identity,
  },
  ...changes,
});
const setup = (imageResult) => {
  const writeImageProvenance = jest.fn(async () => "proof");
  const recordImage = jest.fn(async () => {});
  return {
    input: {
      lane,
      distribution: "debian",
      runId,
      imageResultFile: "/result.json",
      fields,
      skipPublication: false,
      readFile: async () => JSON.stringify(imageResult),
      assertValidationRecord: jest.fn(),
      markPublicationVerified: (value) => value,
      writeImageProvenance,
      recordImage,
      rm: jest.fn(),
      baseKey: "debian",
    },
    writeImageProvenance,
    recordImage,
  };
};

test("rejects a substituted durable run with matching smoke IDs before writes", async () => {
  const otherRun = "1234567890999";
  const value = result({ run_id: otherRun });
  value.container_validation.run_id = otherRun;
  value.container_validation.smoke_job_result.run_id = otherRun;
  value.container_validation.smoke_identity.run_id = otherRun;
  const state = setup(value);
  await expect(completeLaneImage(state.input)).rejects.toThrow("run ID does not match");
  expect(state.writeImageProvenance).not.toHaveBeenCalled();
  expect(state.recordImage).not.toHaveBeenCalled();
});

test("rejects recovery without a durable identity before provenance writes", async () => {
  const state = setup(result());
  state.input.recoveredImageResult = result();
  await expect(completeLaneImage(state.input)).rejects.toThrow("no checkpoint identity");
  expect(state.writeImageProvenance).not.toHaveBeenCalled();
  expect(state.recordImage).not.toHaveBeenCalled();
});

test.each([
  ["lane", { lane: "other-lane" }],
  ["attempt", { attempt: 3 }],
  ["manifest digest", { manifest_digest: `sha256:${"d".repeat(64)}` }],
])("rejects a conflicting BuildKit %s before writes", async (_name, changes) => {
  const value = result();
  value.build = makeBuild(changes);
  const state = setup(value);
  await expect(completeLaneImage(state.input)).rejects.toThrow("BuildKit record does not match");
  expect(state.writeImageProvenance).not.toHaveBeenCalled();
  expect(state.recordImage).not.toHaveBeenCalled();
});

test("rejects a missing run ID before writes", async () => {
  const value = result({ run_id: undefined });
  value.container_validation.run_id = undefined;
  const state = setup(value);
  await expect(completeLaneImage(state.input)).rejects.toThrow("run ID does not match");
  expect(state.writeImageProvenance).not.toHaveBeenCalled();
  expect(state.recordImage).not.toHaveBeenCalled();
});

test.each([
  ["centos-stream", "gluster-centos", "rpm"],
  ["rocky", "gluster-rocky", "rpm"],
  ["alma", "gluster-alma", "rpm"],
  ["oracle", "gluster-oracle", "rpm"],
  ["debian", "gluster-debian", "deb"],
  ["ubuntu", "gluster-ubuntu", "deb"],
])(
  "checks durable run identity through completion for %s",
  async (distribution, repositoryName, format) => {
    const { default: createImageResult } =
      await import("../../../../test-fixtures/image-result.mjs");
    const targetLane = { id: "lane1", version: "27.0.0", format, sourceCommit: commit };
    const imageResult = createImageResult({
      lane: targetLane,
      distribution,
      repositoryName,
      runId,
      digest,
    });
    const targetFields = {
      image_tag: imageResult.image,
      version: imageResult.version,
      package_candidate: imageResult.package_candidate,
      package_provenance: imageResult.package_provenance,
      base_image: imageResult.base_image,
      base_image_digest: imageResult.base_image_digest,
    };
    const makeState = (value) => {
      const writeImageProvenance = jest.fn(async () => "proof");
      const recordImage = jest.fn(async () => {});
      return {
        input: {
          lane: targetLane,
          distribution,
          runId,
          imageResultFile: "/result.json",
          fields: targetFields,
          skipPublication: false,
          readFile: async () => JSON.stringify(value),
          assertValidationRecord: jest.fn(),
          markPublicationVerified: (record) => record,
          writeImageProvenance,
          recordImage,
          rm: jest.fn(),
          baseKey: distribution,
        },
        writeImageProvenance,
        recordImage,
      };
    };
    const valid = makeState(imageResult);
    await completeLaneImage(valid.input);
    expect(valid.writeImageProvenance).toHaveBeenCalledTimes(1);

    const otherRun = "1234567890999";
    const mismatched = structuredClone(imageResult);
    mismatched.run_id = otherRun;
    mismatched.container_validation.run_id = otherRun;
    mismatched.container_validation.smoke_job_result.run_id = otherRun;
    mismatched.container_validation.smoke_identity.run_id = otherRun;
    const invalid = makeState(mismatched);
    await expect(completeLaneImage(invalid.input)).rejects.toThrow("run ID does not match");
    expect(invalid.writeImageProvenance).not.toHaveBeenCalled();
    expect(invalid.recordImage).not.toHaveBeenCalled();
  },
);
