import { test, expect, jest } from "@jest/globals";
import completeImageBuild from "../../../../src/conductor/image/buildkit/complete.mjs";
import runImageSmoke from "../../../../src/conductor/run/image/buildkit/smoke.mjs";
import recordContainerSmokeResult from "../../../../src/package/smoke/container/record.mjs";
import validateImageLabels from "../../../../src/image/labels/validate.mjs";

const digest = `sha256:${"a".repeat(64)}`;
const validationFor = ({ attempt = 1, digestValue = digest, failed = false } = {}) => ({
  run_id: "run-1",
  checks: Object.fromEntries(
    [
      "install",
      "cli_available",
      "volume_create_mount",
      "file_lifecycle",
      "volume_unmount_delete",
      "service_shutdown",
      "image_labels",
    ].map((name) => [
      name,
      name === "image_labels"
        ? { status: "passed", digest: digestValue }
        : { status: failed && name === "file_lifecycle" ? "failed" : "passed" },
    ]),
  ),
  distributions: [
    { id: "debian-bookworm", container_core: { status: failed ? "failed" : "passed" } },
  ],
  smoke_identity: {
    run_id: "run-1",
    lane: "debian-stable",
    request_id: "1234567890124",
    attempt,
    distribution: "debian",
    stage: "smoke-3",
    source_commit: "b".repeat(40),
    candidate_digest: digestValue,
  },
  smoke_job_result: {
    run_id: "run-1",
    lane: "debian-stable",
    request_id: "1234567890124",
    attempt,
    distribution: "debian",
    stage: "smoke-3",
    source_commit: "b".repeat(40),
    candidate_digest: digestValue,
  },
});
const input = (overrides = {}) => ({
  lane: { id: "debian-stable", format: "deb", sourceCommit: "b".repeat(40) },
  distribution: "debian",
  fields: {
    image_tag: "ghcr.io/eliware/gluster-debian:27.0.0",
    version: "27.0.0",
    package_candidate: "candidate",
    package_provenance: "package-proof",
    base_image: "debian:12",
    base_image_digest: digest,
    source_ref: "main",
    source_commit: "b".repeat(40),
    packaging_commit: "c".repeat(40),
    rpm_repo_url: "",
    rpm_metadata_sha256: "",
    deb_repo_url: "https://repo/deb",
  },
  runId: "run-1",
  imageResultFile: "/work/image.json",
  imageBuildLog: "/work/image.log",
  requestId: "1234567890124",
  attempt: 1,
  build: {
    schema: 1,
    provider: "buildkit",
    request_id: "1234567890124",
    lane: "debian-stable",
    attempt: 1,
    source_commit: "b".repeat(40),
    manifest_digest: digest,
    inputs: {
      format: "deb",
      distribution: "debian",
      version: "27.0.0",
      image_tag: "ghcr.io/eliware/gluster-debian:27.0.0",
      base_image: "debian:12",
      base_image_digest: digest,
      package_candidate: "candidate",
      package_provenance: "package-proof",
      repository_url: "https://repo/deb",
      repository_metadata_sha256: "",
    },
  },
  output: "/work/image.oci.tar",
  proofDirectory: "/work/proof",
  proofFiles: { proofPath: "/work/proof/build.json", signaturePath: "/work/proof/build.json.asc" },
  validation: validationFor(),
  source: "oci-archive:/work/image.oci.tar:latest",
  sourceImage: { digest },
  labels: { version: "27.0.0" },
  smokeEnvironment: { CONDUCTOR_GHCR_AUTH_FILE: "/auth.json" },
  skipPublication: false,
  publishImage: jest.fn(async () => digest),
  run: jest.fn(),
  writeFile: jest.fn(async () => {}),
  ...overrides,
});

test("writes a verified image result after publication", async () => {
  const values = input();
  await expect(completeImageBuild(values)).resolves.toEqual({
    imageResultFile: "/work/image.json",
    imageBuildLog: "/work/image.log",
    requestId: "1234567890124",
    sourceDigest: digest,
  });
  expect(values.publishImage).toHaveBeenCalledWith(
    expect.objectContaining({ destination: values.fields.image_tag, authFile: "/auth.json" }),
  );
  expect(values.writeFile).toHaveBeenCalledWith(
    values.imageResultFile,
    expect.stringContaining(`"digest": "${digest}"`),
  );
});

test.each([
  ["request_id", "9999999999999"],
  ["attempt", 2],
  ["lane", "other-lane"],
  ["manifest_digest", `sha256:${"c".repeat(64)}`],
])("rejects a BuildKit record with conflicting %s before publication", async (field, value) => {
  const build = input().build;
  build[field] = value;
  const values = input({ build });
  await expect(completeImageBuild(values)).rejects.toThrow("BuildKit record does not match");
  expect(values.publishImage).not.toHaveBeenCalled();
  expect(values.writeFile).not.toHaveBeenCalled();
});

test("keeps an uncertain publication candidate in the thrown error", async () => {
  const values = input({
    publishImage: jest.fn(async () => {
      throw new Error("registry unavailable");
    }),
  });
  await expect(completeImageBuild(values)).rejects.toMatchObject({
    pendingPublication: {
      destination: values.fields.image_tag,
      digest,
      result: expect.objectContaining({ request_id: "1234567890124" }),
    },
  });
  expect(values.writeFile).not.toHaveBeenCalled();
});

test("writes local validation without publishing", async () => {
  const values = input({ skipPublication: true });
  await completeImageBuild(values);
  expect(values.publishImage).not.toHaveBeenCalled();
  expect(values.writeFile).toHaveBeenCalledWith(
    values.imageResultFile,
    expect.stringContaining('"digest": "local"'),
  );
});

test.each([
  [validationFor({ failed: true }), "validation check failed"],
  [validationFor({ attempt: 2 }), "identity does not match"],
  [validationFor({ digestValue: `sha256:${"d".repeat(64)}` }), "identity does not match"],
  [undefined, "validation record is missing"],
])("rejects invalid Smoke-3 proof before publication", async (validation, message) => {
  const values = input({ validation });
  await expect(completeImageBuild(values)).rejects.toThrow(message);
  expect(values.publishImage).not.toHaveBeenCalled();
  expect(values.writeFile).not.toHaveBeenCalled();
});

test.each([
  "run_id",
  "lane",
  "request_id",
  "attempt",
  "distribution",
  "stage",
  "source_commit",
  "candidate_digest",
])("rejects a mismatched observed %s before publication", async (field) => {
  const validation = validationFor();
  validation.smoke_job_result[field] = field === "attempt" ? 2 : "mismatched";
  const values = input({ validation });
  await expect(completeImageBuild(values)).rejects.toThrow("identity does not match");
  expect(values.publishImage).not.toHaveBeenCalled();
  expect(values.writeFile).not.toHaveBeenCalled();
});

test("rejects a missing stored Smoke-3 identity before publication", async () => {
  const validation = validationFor();
  delete validation.smoke_identity;
  const values = input({ validation });
  await expect(completeImageBuild(values)).rejects.toThrow("identity does not match");
  expect(values.publishImage).not.toHaveBeenCalled();
  expect(values.writeFile).not.toHaveBeenCalled();
});

test("rejects a missing observed result before publication", async () => {
  const validation = validationFor();
  delete validation.smoke_job_result;
  const values = input({ validation });
  await expect(completeImageBuild(values)).rejects.toThrow("identity does not match");
  expect(values.publishImage).not.toHaveBeenCalled();
});

test.each(["run_id", "distribution", "image_labels.digest"])(
  "rejects mismatched outer %s before publication",
  async (field) => {
    const validation = validationFor();
    if (field === "run_id") validation.run_id = "other-run";
    if (field === "distribution") validation.distributions[0].id = "ubuntu-noble";
    if (field === "image_labels.digest")
      validation.checks.image_labels.digest = `sha256:${"d".repeat(64)}`;
    const values = input({ validation });
    await expect(completeImageBuild(values)).rejects.toThrow();
    expect(values.publishImage).not.toHaveBeenCalled();
    expect(values.writeFile).not.toHaveBeenCalled();
  },
);

const smokeOutput = async (variant) => {
  const files = new Map();
  const identity = {
    run_id: "run-1",
    lane: "debian-stable",
    request_id: "1234567890124",
    attempt: 2,
    distribution: "debian",
    stage: "smoke-3",
    source_commit: "b".repeat(40),
    candidate_digest: digest,
  };
  const run = jest.fn(async (_command, _args, options) => {
    const expectedLabels = { "org.eliware.gluster.distribution": "debian" };
    const labels = validateImageLabels({ ...expectedLabels }, expectedLabels);
    const observed = { ...identity };
    const checks = { image_labels: { status: "passed", digest, fields: Object.keys(labels) } };
    const record = await recordContainerSmokeResult({
      runId: "run-1",
      resultFile: options.env.CONTAINER_VALIDATION_FILE,
      distribution: "debian-bookworm",
      label: "Debian 12",
      status: "passed",
      detail: "isolated smoke result",
      repositoryDetail: "checked by conductor",
      provenanceDetail: "checked by conductor",
      smokeValidation: { ...observed, checks },
      generated: "2026-12-28T00:00:00Z",
      write: async (file, data) => files.set(file, data),
    });
    files.set(options.env.CONTAINER_VALIDATION_FILE, JSON.stringify(record));
  });
  const validation = await runImageSmoke({
    lane: { id: "debian-stable", format: "deb", sourceCommit: "b".repeat(40) },
    distribution: "debian",
    environment: {},
    repoRoot: "/app",
    imageResultFile: "/work/result.json",
    runId: "run-1",
    requestId: identity.request_id,
    attempt: 2,
    source: "oci-archive:/work/image.tar:latest",
    digest,
    run,
    rm: jest.fn(),
    readFile: async (file) => files.get(file),
    writeFile: async (file, data) => files.set(file, data),
  });
  if (variant === "missing") delete validation.smoke_job_result;
  if (variant === "stale") validation.smoke_job_result.attempt = 1;
  if (variant === "failed") validation.checks.install.status = "failed";
  if (variant === "mismatched")
    validation.smoke_job_result.candidate_digest = `sha256:${"d".repeat(64)}`;
  return validation;
};

test.each(["missing", "stale", "failed", "mismatched"])(
  "rejects %s writer proof before the mock publisher",
  async (variant) => {
    const validation = await smokeOutput(variant);
    const values = input({ attempt: 2, build: { ...input().build, attempt: 2 }, validation });
    await expect(completeImageBuild(values)).rejects.toThrow();
    expect(values.publishImage).not.toHaveBeenCalled();
    expect(values.writeFile).not.toHaveBeenCalled();
  },
);

test("publishes the valid writer proof control once", async () => {
  const validation = await smokeOutput("valid");
  const values = input({ attempt: 2, build: { ...input().build, attempt: 2 }, validation });
  await completeImageBuild(values);
  expect(values.publishImage).toHaveBeenCalledTimes(1);
});
