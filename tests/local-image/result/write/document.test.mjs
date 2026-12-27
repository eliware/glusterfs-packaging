import { expect, test } from "@jest/globals";
import createLocalImageResult from "../../../../src/local-image/result/write/document.mjs";

test("assembles a published local image result", () => {
  const config = {
    image: "ghcr.io/eliware/gluster:11.2",
    version: "11.2",
    distribution: "debian",
    packageFormat: "deb",
    packageCandidate: "candidate",
    packageProvenance: "provenance.json",
    baseImage: "debian:12",
    baseImageDigest: "sha256:base",
    sourceRef: "v11.2",
    sourceCommit: "source",
    packagingCommit: "packaging",
    rpmRepoUrl: "",
    rpmMetadataSha256: "",
    debRepoUrl: "/debian/stable",
    buildLog: "/build.log",
    conductorRunId: "run-1",
  };
  expect(
    createLocalImageResult({
      config,
      pushedDigest: "sha256:published",
      validation: { passed: true },
    }),
  ).toEqual({
    image: config.image,
    digest: "sha256:published",
    version: "11.2",
    distribution: "debian",
    package_format: "deb",
    package_candidate: "candidate",
    package_provenance: "provenance.json",
    base_image: "debian:12",
    base_image_digest: "sha256:base",
    source_ref: "v11.2",
    source_commit: "source",
    packaging_commit: "packaging",
    rpm_repo_url: "",
    rpm_metadata_sha256: "",
    deb_repo_url: "/debian/stable",
    build_log: "/build.log",
    container_validation: { passed: true },
    workflow: null,
    run_id: "run-1",
  });
});

test("marks an unpublished local image digest", () => {
  expect(
    createLocalImageResult({
      config: { image: "local", conductorRunId: "run-2" },
      pushedDigest: undefined,
      validation: {},
    }).digest,
  ).toBe("local");
});
