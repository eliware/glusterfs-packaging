import { test, expect, jest } from "@jest/globals";
import completeImageBuild from "../../../../src/conductor/image/buildkit/complete.mjs";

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
    ].map((name) => [name, { status: failed && name === "file_lifecycle" ? "failed" : "passed" }]),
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
  build: { provider: "buildkit", manifest_digest: digest },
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
  [validationFor({ attempt: 2 }), "matching Smoke-3 proof"],
  [validationFor({ digestValue: `sha256:${"d".repeat(64)}` }), "matching Smoke-3 proof"],
  [undefined, "validation record is missing"],
])("rejects invalid Smoke-3 proof before publication", async (validation, message) => {
  const values = input({ validation });
  await expect(completeImageBuild(values)).rejects.toThrow(message);
  expect(values.publishImage).not.toHaveBeenCalled();
  expect(values.writeFile).not.toHaveBeenCalled();
});
