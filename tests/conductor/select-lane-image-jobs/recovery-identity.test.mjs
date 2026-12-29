import { expect, jest, test } from "@jest/globals";
import getImageRecoveryIdentity from "../../../src/conductor/select-lane-image-jobs/recovery-identity.mjs";
import runSelectLaneImageJobs from "../../../src/conductor/select-lane-image-jobs.mjs";
import createImageResult from "../../../test-fixtures/image-result.mjs";
import createImageBuildRecord from "../../../test-fixtures/image-build-record.mjs";
import expectedImageLabels from "../../../src/conductor/image/expected-labels.mjs";

const runId = "1234567890123";
const requestId = "1234567890124";
const digest = `sha256:${"a".repeat(64)}`;
const lane = { id: "lane1", format: "deb", sourceCommit: "b".repeat(40) };
const result = () => {
  const value = {
    run_id: runId,
    request_id: requestId,
    attempt: 2,
    image: "ghcr.io/eliware/gluster-debian:1",
    digest,
    version: "1",
    distribution: "debian",
    source_commit: lane.sourceCommit,
    source_ref: "main",
    packaging_commit: "c".repeat(40),
    base_image: "debian:12",
    base_image_digest: `sha256:${"c".repeat(64)}`,
    package_candidate: "candidate",
    package_provenance: "package-proof",
    deb_repo_url: "https://repo.invalid/deb",
    rpm_repo_url: "",
    rpm_metadata_sha256: "",
  };
  const identity = {
    run_id: runId,
    lane: lane.id,
    request_id: requestId,
    attempt: 2,
    distribution: "debian",
    stage: "smoke-3",
    source_commit: lane.sourceCommit,
    candidate_digest: digest,
  };
  const expectedLabels = expectedImageLabels({ lane, distribution: "debian", fields: value });
  const imageLabelProof = {
    status: "passed",
    digest,
    fields: Object.keys(expectedLabels),
    values: expectedLabels,
  };
  value.container_validation = {
    run_id: runId,
    checks: {
      install: { status: "passed" },
      cli_available: { status: "passed" },
      volume_create_mount: { status: "passed" },
      file_lifecycle: { status: "passed" },
      volume_unmount_delete: { status: "passed" },
      service_shutdown: { status: "passed" },
      image_labels: imageLabelProof,
    },
    distributions: [{ id: "debian-bookworm", container_core: { status: "passed" } }],
    smoke_job_result: {
      ...identity,
      checks: { image_labels: imageLabelProof },
    },
    smoke_identity: identity,
  };
  value.build = createImageBuildRecord({ lane, distribution: "debian", result: value });
  return value;
};
const packagingCommit = "c".repeat(40);
const options = { runId, lane, distribution: "debian", packagingCommit };
const selectLaneImageJobs = (input) =>
  runSelectLaneImageJobs({ ...input, packagingCommit: input.packagingCommit ?? packagingCommit });

test("returns matching durable request and build identities", () => {
  expect(getImageRecoveryIdentity(result(), options)).toEqual({
    run_id: runId,
    request_id: requestId,
    attempt: 2,
    build_request_id: requestId,
    build_attempt: 2,
  });
});

test.each([
  ["missing provider", (value) => delete value.build.provider],
  ["unknown provider", (value) => (value.build.provider = "unknown")],
  ["run ID", (value) => (value.run_id = "1234567890999")],
  ["request ID", (value) => (value.request_id = "1234567890125")],
  ["attempt", (value) => (value.attempt = 1)],
  ["build lane", (value) => (value.build.lane = "other")],
  ["manifest digest", (value) => (value.build.manifest_digest = `sha256:${"d".repeat(64)}`)],
])("rejects a pending build with a conflicting %s", (_name, mutate) => {
  const pending = result();
  mutate(pending);
  expect(() => getImageRecoveryIdentity(pending, options)).toThrow();
});

const targetCases = [
  ["centos-stream", "centos-stream", "gluster-centos", "rpm"],
  ["rocky", "rocky", "gluster-rocky", "rpm"],
  ["alma", "alma", "gluster-alma", "rpm"],
  ["oracle", "oracle", "gluster-oracle", "rpm"],
  ["debian", "debian", "gluster-debian", "deb"],
  ["ubuntu", "ubuntu", "gluster-ubuntu", "deb"],
];
const selection = ({
  distribution,
  repositoryName,
  result,
  format = "deb",
  runId = "1234567890123",
}) => {
  const imageInputsMatch = jest.fn(() => true);
  const run = jest.fn(async () => ({ stdout: "verified" }));
  return {
    imageInputsMatch,
    run,
    select: selectLaneImageJobs({
      lane: { id: "lane1", version: "1", format, sourceCommit: "b".repeat(40) },
      runId,
      packagingCommit,
      targets: [[distribution, distribution, repositoryName]],
      checkpoint: {
        images: {
          [distribution]: {
            status: "published",
            provenance: "/proof",
            package_candidate: "lane1-1",
            base_image: "debian:12",
            base_image_digest: `sha256:${"c".repeat(64)}`,
            distribution,
            source_commit: "b".repeat(40),
            result,
          },
        },
      },
      imageInputsMatch,
      env: (_name, fallback) => fallback,
      exists: async () => true,
      run,
      readFile: async () =>
        JSON.stringify({
          record: {
            kind: "image",
            image: result.image,
            digest: result.digest,
            source: { commit: "b".repeat(40) },
            distribution,
          },
        }),
      repoRoot: "/repo",
      log: jest.fn(),
    }),
  };
};

test.each(targetCases)(
  "rejects a matching substituted run before checkpoint reuse for %s",
  async (distribution, _baseKey, repositoryName, format) => {
    const value = createImageResult({
      lane: { id: "lane1", version: "1", format, sourceCommit: "b".repeat(40) },
      distribution,
      repositoryName,
      provider: "buildkit",
    });
    const substitute = "1234567890999";
    value.run_id = substitute;
    value.container_validation.run_id = substitute;
    value.container_validation.smoke_job_result.run_id = substitute;
    value.container_validation.smoke_identity.run_id = substitute;
    const state = selection({ distribution, repositoryName, result: value, format });
    const selected = await state.select;
    expect(selected.images).toHaveLength(0);
    expect(selected.imageJobs).toHaveLength(1);
    expect(state.imageInputsMatch).not.toHaveBeenCalled();
    expect(state.run).not.toHaveBeenCalled();
  },
);

test.each(targetCases)(
  "rebuilds %s when nested label evidence conflicts",
  async (distribution, _base, repositoryName, format) => {
    const lane = { id: "lane1", version: "1", format, sourceCommit: "b".repeat(40) };
    const value = createImageResult({ lane, distribution, repositoryName });
    value.container_validation.smoke_job_result.checks.image_labels.digest = `sha256:${"9".repeat(64)}`;
    const state = selection({ distribution, repositoryName, result: value, format });
    const selected = await state.select;
    expect(selected.images).toHaveLength(0);
    expect(selected.imageJobs).toHaveLength(1);
    expect(state.imageInputsMatch).not.toHaveBeenCalled();
    expect(state.run).not.toHaveBeenCalled();
  },
);

test.each([undefined, "unknown"])(
  "rejects pending direct builds with provider %s before recovery",
  async (provider) => {
    const value = createImageResult({
      lane: { id: "lane1", version: "1", format: "deb", sourceCommit: "b".repeat(40) },
      distribution: "debian",
      repositoryName: "gluster-debian",
      provider: provider ?? null,
    });
    const run = jest.fn();
    await expect(
      selectLaneImageJobs({
        lane: { id: "lane1", version: "1", format: "deb", sourceCommit: "b".repeat(40) },
        runId,
        targets: [["debian", "debian", "gluster-debian"]],
        checkpoint: {
          images: {
            debian: {
              pending_publication: {
                destination: value.image,
                digest: value.digest,
                result: value,
              },
            },
          },
        },
        imageInputsMatch: jest.fn(),
        env: (_name, fallback) => fallback,
        exists: async () => false,
        run,
        readFile: async () => "{}",
        log: jest.fn(),
      }),
    ).rejects.toThrow("no supported BuildKit provider");
    expect(run).not.toHaveBeenCalled();
  },
);

test("keeps historical published records readable with complete smoke IDs", async () => {
  const lane = { id: "lane1", version: "1", format: "deb", sourceCommit: "a".repeat(40) };
  const saved = createImageResult({
    lane,
    distribution: "debian",
    repositoryName: "gluster-debian",
    provider: "actions",
  });
  delete saved.run_id;
  delete saved.container_validation.run_id;
  delete saved.container_validation.smoke_job_result.run_id;
  delete saved.container_validation.smoke_identity.run_id;
  const result = await selectLaneImageJobs({
    lane,
    runId,
    targets: [["debian", "debian", "gluster-debian"]],
    checkpoint: { images: { debian: { provenance: "/proof", result: saved } } },
    imageInputsMatch: ({ provenanceExists }) => provenanceExists,
    run: jest.fn(async () => {}),
    repoRoot: "/repo",
    readFile: async () =>
      JSON.stringify({
        record: {
          kind: "image",
          image: saved.image,
          digest: saved.digest,
          source: { commit: lane.sourceCommit },
          distribution: "debian",
        },
      }),
    env: () => "/publish",
    exists: async () => true,
    log: jest.fn(),
  });
  expect(result.images).toEqual([saved]);
});

test("rebuilds a published checkpoint with an unknown build provider", async () => {
  const saved = createImageResult({
    lane,
    distribution: "debian",
    repositoryName: "gluster-debian",
  });
  saved.build.provider = "unknown";
  const imageInputsMatch = jest.fn(() => true);
  const result = await selectLaneImageJobs({
    lane,
    runId,
    targets: [["debian", "debian", "gluster-debian"]],
    checkpoint: { images: { debian: { provenance: "/proof", result: saved } } },
    imageInputsMatch,
    env: (_name, fallback) => fallback,
    exists: async () => true,
    log: jest.fn(),
  });
  expect(result.imageJobs).toHaveLength(1);
  expect(imageInputsMatch).not.toHaveBeenCalled();
});
