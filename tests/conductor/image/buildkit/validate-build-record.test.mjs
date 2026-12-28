import { expect, jest, test } from "@jest/globals";
import validateImageBuildRecord from "../../../../src/conductor/image/buildkit/validate-build-record.mjs";
import createImageBuildRecord from "../../../../test-fixtures/image-build-record.mjs";
import completeImageBuild from "../../../../src/conductor/image/buildkit/complete.mjs";
import createImageResult from "../../../../test-fixtures/image-result.mjs";

const digest = `sha256:${"a".repeat(64)}`;
const lane = { id: "lane-1", format: "deb", sourceCommit: "b".repeat(40) };
const result = {
  image: "ghcr.io/eliware/gluster-debian:27.0.0",
  digest,
  version: "27.0.0",
  request_id: "1234567890124",
  attempt: 2,
  source_ref: "main",
  source_commit: lane.sourceCommit,
  packaging_commit: "c".repeat(40),
  base_image: "debian:12",
  base_image_digest: `sha256:${"d".repeat(64)}`,
  package_candidate: "lane-1-27.0.0",
  package_provenance: "package.json",
  deb_repo_url: "https://repo.invalid/debian",
  rpm_repo_url: "",
  rpm_metadata_sha256: "",
};
const build = createImageBuildRecord({ lane, distribution: "debian", result });
const input = (overrides = {}) => ({
  build,
  lane,
  distribution: "debian",
  result,
  packagingCommit: result.packaging_commit,
  ...overrides,
});

test("accepts a complete BuildKit record for its candidate", () => {
  expect(validateImageBuildRecord(input())).toBe(build);
});

test.each([
  ["provider", "unknown"],
  ["request_id", "1234567890125"],
  ["attempt", 3],
  ["lane", "other-lane"],
  ["source_commit", "e".repeat(40)],
  ["packaging_commit", "f".repeat(40)],
  ["manifest_digest", `sha256:${"e".repeat(64)}`],
  ["platform", "linux/arm64"],
  ["builder_digest", "invalid"],
  ["inputs_sha256", "0".repeat(64)],
  ["logs_sha256", "invalid"],
  ["outputs", []],
])("rejects a BuildKit record with invalid %s", (field, value) => {
  const changed = { ...build, [field]: value };
  expect(() => validateImageBuildRecord(input({ build: changed }))).toThrow(
    "BuildKit record does not match",
  );
});

test.each([
  ["missing request ID", { request_id: undefined }],
  ["request ID", { request_id: "not-decimal" }],
  ["attempt", { attempt: 0 }],
  ["schema", { schema: 2 }],
])("rejects an invalid BuildKit %s type", (_name, changes) => {
  expect(() => validateImageBuildRecord(input({ build: { ...build, ...changes } }))).toThrow(
    "BuildKit record does not match",
  );
});

test.each([
  ["missing source commit", { sourceCommit: undefined }],
  ["source commit", { sourceCommit: "short" }],
  ["missing candidate digest", { digest: undefined }],
  ["candidate digest", { digest: "sha256:bad" }],
])("rejects an invalid candidate %s", (_name, changes) => {
  const changed = Object.hasOwn(changes, "sourceCommit")
    ? input({ lane: { ...lane, ...changes } })
    : input({ result: { ...result, ...changes } });
  expect(() => validateImageBuildRecord(changed)).toThrow("BuildKit record does not match");
});

test("rejects BuildKit input that names a different candidate", () => {
  const changedInputs = { ...build.inputs, image_tag: "other:image" };
  const changed = {
    ...build,
    inputs: changedInputs,
    inputs_sha256: build.inputs_sha256,
  };
  expect(() => validateImageBuildRecord(input({ build: changed }))).toThrow(
    "BuildKit record does not match",
  );
});

test("rejects an output with an invalid hash", () => {
  const changed = { ...build, outputs: [{ ...build.outputs[0], sha256: "invalid" }] };
  expect(() => validateImageBuildRecord(input({ build: changed }))).toThrow(
    "BuildKit record does not match",
  );
});

test("rejects a self-consistent proof from another conductor revision", () => {
  const staleResult = { ...result, packaging_commit: "9".repeat(40) };
  const staleBuild = createImageBuildRecord({ lane, distribution: "debian", result: staleResult });
  expect(() =>
    validateImageBuildRecord({
      build: staleBuild,
      lane,
      distribution: "debian",
      result: staleResult,
      packagingCommit: result.packaging_commit,
    }),
  ).toThrow("BuildKit record does not match");
});

test.each([
  ["path", { path: "other.tar" }],
  ["size", { size: 0 }],
  ["hash", { sha256: "invalid" }],
])("rejects an output with invalid %s metadata", (_field, change) => {
  const changed = { ...build, outputs: [{ ...build.outputs[0], ...change }] };
  expect(() => validateImageBuildRecord(input({ build: changed }))).toThrow(
    "BuildKit record does not match",
  );
});

const imageTargets = [
  ["centos-stream", "gluster-centos", "rpm"],
  ["rocky", "gluster-rocky", "rpm"],
  ["alma", "gluster-alma", "rpm"],
  ["oracle", "gluster-oracle", "rpm"],
  ["debian", "gluster-debian", "deb"],
  ["ubuntu", "gluster-ubuntu", "deb"],
];
const invalidMutations = [
  ["missing inputs", (build) => delete build.inputs],
  ["packaging commit", (build) => delete build.packaging_commit],
  ["builder digest", (build) => delete build.builder_digest],
  ["input hash", (build) => delete build.inputs_sha256],
  ["outputs", (build) => delete build.outputs],
  ["logs hash", (build) => delete build.logs_sha256],
  ["platform", (build) => delete build.platform],
  ["changed input hash", (build) => (build.inputs_sha256 = "0".repeat(64))],
  ["wrong packaging commit", (build) => (build.packaging_commit = "9".repeat(40))],
  [
    "nested label status",
    (_build, validation) => (validation.smoke_job_result.checks.image_labels.status = "failed"),
  ],
  [
    "nested label digest",
    (_build, validation) =>
      (validation.smoke_job_result.checks.image_labels.digest = `sha256:${"9".repeat(64)}`),
  ],
  [
    "candidate source commit",
    (_build, _validation, fields) => (fields.source_commit = "9".repeat(40)),
  ],
];

test.each(imageTargets.flatMap((target) => invalidMutations.map((mutation) => [target, mutation])))(
  "blocks %s mutation before direct image writes",
  async ([distribution, repositoryName, format], [_name, mutate]) => {
    const targetLane = { id: "lane1", version: "1", format, sourceCommit: "b".repeat(40) };
    const candidate = createImageResult({ lane: targetLane, distribution, repositoryName });
    const buildRecord = structuredClone(candidate.build);
    const validation = structuredClone(candidate.container_validation);
    const fields = {
      image_tag: candidate.image,
      version: candidate.version,
      package_candidate: candidate.package_candidate,
      package_provenance: candidate.package_provenance,
      base_image: candidate.base_image,
      base_image_digest: candidate.base_image_digest,
      source_ref: candidate.source_ref,
      source_commit: candidate.source_commit,
      packaging_commit: candidate.packaging_commit,
      rpm_repo_url: candidate.rpm_repo_url,
      rpm_metadata_sha256: candidate.rpm_metadata_sha256,
      deb_repo_url: candidate.deb_repo_url,
    };
    mutate(buildRecord, validation, fields);
    const publishImage = jest.fn(async () => candidate.digest);
    const writeFile = jest.fn(async () => {});
    await expect(
      completeImageBuild({
        lane: targetLane,
        distribution,
        fields,
        runId: candidate.run_id,
        imageResultFile: "/result.json",
        imageBuildLog: "/build.log",
        requestId: candidate.request_id,
        attempt: candidate.attempt,
        build: buildRecord,
        output: "/image.oci.tar",
        proofDirectory: "/proof",
        proofFiles: { proofPath: "/proof/build.json", signaturePath: "/proof/build.json.asc" },
        validation,
        source: "oci-archive:/image.oci.tar:latest",
        sourceImage: { digest: candidate.digest },
        labels: {},
        smokeEnvironment: {},
        skipPublication: false,
        publishImage,
        run: jest.fn(),
        writeFile,
      }),
    ).rejects.toThrow();
    expect(publishImage).not.toHaveBeenCalled();
    expect(writeFile).not.toHaveBeenCalled();
  },
);
