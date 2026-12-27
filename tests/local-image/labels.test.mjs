import { expect, jest, test } from "@jest/globals";
import verifyLocalImageLabels from "../../src/local-image/labels.mjs";

test("runs the image label validator with published image metadata", async () => {
  const loggedInteractive = jest.fn(async () => {});
  await verifyLocalImageLabels({
    repoRoot: "/repo",
    image: "ghcr.io/eliware/gluster:11.2",
    packageFormat: "deb",
    version: "11.2",
    baseImage: "debian:12",
    baseImageDigest: "sha256:base",
    distribution: "debian",
    packagingCommit: "packaging",
    sourceRef: "v11.2",
    sourceCommit: "source",
    packageCandidate: "candidate",
    packageProvenance: "provenance.json",
    rpmRepoUrl: "",
    rpmMetadataSha256: "",
    debRepoUrl: "https://example.test/debian",
    validationFile: "/validation.json",
    runtime: "docker",
    conductorRunId: "run-1",
    loggedInteractive,
  });
  expect(loggedInteractive).toHaveBeenCalledWith("node", ["/repo/bin/image-labels.mjs"], {
    env: expect.objectContaining({
      IMAGE: "ghcr.io/eliware/gluster:11.2",
      PACKAGE_FORMAT: "deb",
      BASE_IMAGE_DIGEST: "sha256:base",
      SOURCE_COMMIT: "source",
      DEB_REPO_URL: "https://example.test/debian",
      CONDUCTOR_RUN_ID: "run-1",
    }),
  });
});
