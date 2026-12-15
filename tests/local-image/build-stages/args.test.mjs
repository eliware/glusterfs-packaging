import { test, expect } from "@jest/globals";
import imageBuildArgs from "../../../src/local-image/build-stages/args.mjs";

const config = (overrides = {}) => ({
  dockerfile: "containers/gluster.Dockerfile",
  image: "ghcr.io/example/gluster:11.2",
  baseImage: "debian:12",
  baseImageDigest: "sha256:base",
  distribution: "debian",
  packagingCommit: "packaging-sha",
  sourceRef: "v11.2",
  sourceCommit: "source-sha",
  packageCandidate: "debian-stable-11.2",
  packageProvenance: "provenance.json",
  packageRepositoryRoot: "/repo",
  packageSigningKeyRoot: "/repo/keys",
  packageFormat: "deb",
  version: "11.2",
  debRepoUrl: "https://repo.example/debian",
  ...overrides,
});

test("builds Docker arguments for Debian images using the local repository context", () => {
  const args = imageBuildArgs(config());
  expect(args.slice(0, 9)).toEqual([
    "build",
    "--build-context",
    "package-repository=/repo",
    "--build-context",
    "repository-key=/repo/keys",
    "--file",
    "containers/gluster.Dockerfile",
    "--tag",
    "ghcr.io/example/gluster:11.2",
  ]);
  expect(args).toContain("GLUSTER_VERSION=11.2");
  expect(args).toContain("DEB_REPO_URL=https://repo.example/debian");
  expect(args).toContain("package-repository=/repo");
});

test("builds Docker arguments for RPM images", () => {
  const args = imageBuildArgs(
    config({
      packageFormat: "rpm",
      distribution: "centos-stream",
      rpmRepoUrl: "https://repo.example/rpm",
      rpmMetadataSha256: "metadata-sha",
    }),
  );
  expect(args).toContain("RELEASE_VERSION=11.2");
  expect(args).toContain("RPM_REPO_URL=https://repo.example/rpm");
  expect(args).toContain("RPM_METADATA_SHA256=metadata-sha");
});

test("requires repository details and rejects unsupported package formats", () => {
  expect(() => imageBuildArgs(config({ debRepoUrl: "" }))).toThrow("DEB_REPO_URL is required");
  expect(() => imageBuildArgs(config({ packageFormat: "rpm", rpmRepoUrl: "" }))).toThrow(
    "RPM_REPO_URL is required",
  );
  expect(() =>
    imageBuildArgs(
      config({
        packageFormat: "rpm",
        rpmRepoUrl: "https://repo.example/rpm",
        rpmMetadataSha256: "",
      }),
    ),
  ).toThrow("RPM_METADATA_SHA256 is required");
  expect(() => imageBuildArgs(config({ packageFormat: "container" }))).toThrow(
    "unsupported package format: container",
  );
});
