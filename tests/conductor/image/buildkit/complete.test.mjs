import { test, expect, jest } from "@jest/globals";
import completeImageBuild from "../../../../src/conductor/image/buildkit/complete.mjs";

const digest = `sha256:${"a".repeat(64)}`;
const input = (overrides = {}) => ({
  lane: { id: "debian-stable", format: "deb" },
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
  build: { provider: "buildkit", manifest_digest: digest },
  output: "/work/image.oci.tar",
  proofDirectory: "/work/proof",
  proofFiles: { proofPath: "/work/proof/build.json", signaturePath: "/work/proof/build.json.asc" },
  validation: { status: "passed" },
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
