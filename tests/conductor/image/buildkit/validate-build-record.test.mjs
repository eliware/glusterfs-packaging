import { expect, test } from "@jest/globals";
import validateImageBuildRecord from "../../../../src/conductor/image/buildkit/validate-build-record.mjs";

const digest = `sha256:${"a".repeat(64)}`;
const lane = { id: "lane-1", format: "deb", sourceCommit: "b".repeat(40) };
const result = {
  image: "ghcr.io/eliware/gluster-debian:27.0.0",
  digest,
  version: "27.0.0",
  request_id: "1234567890124",
  attempt: 2,
  base_image: "debian:12",
  base_image_digest: `sha256:${"c".repeat(64)}`,
  package_candidate: "lane-1-27.0.0",
  package_provenance: "package.json",
  deb_repo_url: "https://repo.invalid/debian",
  rpm_repo_url: "",
  rpm_metadata_sha256: "",
};
const build = {
  schema: 1,
  provider: "buildkit",
  request_id: result.request_id,
  attempt: result.attempt,
  lane: lane.id,
  source_commit: lane.sourceCommit,
  manifest_digest: digest,
  inputs: {
    format: lane.format,
    distribution: "debian",
    version: result.version,
    image_tag: result.image,
    base_image: result.base_image,
    base_image_digest: result.base_image_digest,
    package_candidate: result.package_candidate,
    package_provenance: result.package_provenance,
    repository_url: result.deb_repo_url,
    repository_metadata_sha256: "",
  },
};
const input = (overrides = {}) => ({ build, lane, distribution: "debian", result, ...overrides });

test("accepts a complete BuildKit record for its candidate", () => {
  expect(validateImageBuildRecord(input())).toBe(build);
});

test.each([
  ["provider", "unknown"],
  ["request_id", "1234567890125"],
  ["attempt", 3],
  ["lane", "other-lane"],
  ["source_commit", "d".repeat(40)],
  ["manifest_digest", `sha256:${"e".repeat(64)}`],
])("rejects a BuildKit record with a conflicting %s", (field, value) => {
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
  const changed = { ...build, inputs: { ...build.inputs, image_tag: "other:image" } };
  expect(() => validateImageBuildRecord(input({ build: changed }))).toThrow(
    "BuildKit record does not match",
  );
});
