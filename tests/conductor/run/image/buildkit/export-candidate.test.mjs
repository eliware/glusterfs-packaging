import { expect, jest, test } from "@jest/globals";

const exportOciImage = jest.fn(async () => ({
  worker: { id: "worker-a" },
  image: { digest: `sha256:${"a".repeat(64)}` },
}));
jest.unstable_mockModule("../../../../../src/conductor/run/image/export.mjs", () => ({
  default: exportOciImage,
}));
const { default: exportImageCandidate } =
  await import("../../../../../src/conductor/run/image/buildkit/export-candidate.mjs");

test("builds and exports a labeled candidate with the requested identity", async () => {
  const lane = {
    id: "debian-stable",
    format: "deb",
    version: "27.0.0",
    sourceRef: "main",
    sourceCommit: "b".repeat(40),
  };
  const input = {
    lane,
    distribution: "debian",
    fields: {
      image_tag: "ghcr.io/eliware/debian12-gluster:27.0.0",
      package_candidate: "candidate",
      package_provenance: "proof",
      package_repository_root: "/repo",
      package_signing_key_root: "/keys",
      base_image: "debian:12",
      base_image_digest: `sha256:${"c".repeat(64)}`,
      packaging_commit: "d".repeat(40),
      deb_repo_url: "https://repo/deb",
    },
    requestId: "1234567890123",
    signal: new AbortController().signal,
    reserveBuildWorker: jest.fn(),
    runBuildctl: jest.fn(),
    context: { context: "/context", dockerfile: "/context/Dockerfile" },
    output: "/image.oci.tar",
    logFile: "/image.log",
    run: jest.fn(),
    rm: jest.fn(),
  };
  const result = await exportImageCandidate(input);
  expect(result.source).toBe("oci-archive:/image.oci.tar:latest");
  expect(result.buildArgs).toContain("DEB_REPO_URL=https://repo/deb");
  expect(exportOciImage).toHaveBeenCalledWith(
    expect.objectContaining({
      requestId: input.requestId,
      output: input.output,
      expectedLabels: expect.objectContaining({
        "org.opencontainers.image.revision": input.fields.packaging_commit,
      }),
    }),
  );
});
