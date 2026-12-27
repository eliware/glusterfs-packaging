import { test, expect } from "@jest/globals";
import resolveCandidatePaths from "../../../src/package-build/candidate/paths.mjs";

const readEnv = (key, fallback) => fallback;
const settings = {
  format: "deb",
  candidateDir: "/candidate",
  workspaceDir: "/workspace",
  targetOs: "ubuntu",
  suite: "noble",
  version: "1.2",
  channel: "stable",
  runId: "run-1",
};

test("derives Debian package, builder, and cache paths", () => {
  expect(
    resolveCandidatePaths({ settings, repoRoot: "/repo", readEnv, cacheFamily: "ubuntu" }),
  ).toMatchObject({
    packageDir: "/candidate/deb/ubuntu/noble/amd64/1.2",
    containerPackageDir: "/candidate/deb/ubuntu/noble/amd64/1.2",
    builderImage: "eliware/glusterfs-ubuntu-noble-package-builder:local",
    builderDockerfile: "/repo/containers/ubuntu-noble-builder.Dockerfile",
    cacheDir: "/var/lib/eliware/glusterfs-packaging/ccaches/ubuntu",
    checkoutDir: "/var/lib/eliware/glusterfs-packaging/checkouts/stable",
  });
});

test("selects the RPM builder and custom state roots", () => {
  const paths = resolveCandidatePaths({
    settings: { ...settings, format: "rpm", targetOs: "epel10" },
    repoRoot: "/repo",
    cacheFamily: "rhel",
    readEnv: (key, fallback) =>
      ({ BUILD_STATE_ROOT: "/state", CANDIDATE_ID: "epel10" })[key] ?? fallback,
  });
  expect(paths.builderImage).toContain("el10");
  expect(paths.builderDockerfile).toBe("/repo/containers/centos10-builder.Dockerfile");
  expect(paths.cacheDir).toBe("/state/ccaches/rhel");
  expect(paths.buildLog).toBe("/workspace/logs/run-1/epel10.log");
});

test("selects the Debian builder for Debian targets", () => {
  const paths = resolveCandidatePaths({
    settings: { ...settings, targetOs: "debian" },
    repoRoot: "/repo",
    readEnv,
    cacheFamily: "debian",
  });
  expect(paths.builderDockerfile).toBe("/repo/containers/debian-bookworm-builder.Dockerfile");
});
