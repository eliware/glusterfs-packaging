import { expect, jest, test } from "@jest/globals";
const values = {
  PACKAGE_FORMAT: "deb",
  CANDIDATE_DIR: "/candidate",
  WORKSPACE_DIR: "/workspace",
  TARGET_OS: "ubuntu",
  DEB_SUITE: "noble",
  GLUSTER_VERSION: "1",
  PACKAGE_VERSION: "1",
  CHANNEL: "rolling",
  SOURCE_REF: "devel",
  SOURCE_COMMIT: "abc",
  CONDUCTOR_RUN_ID: "run",
};
jest.unstable_mockModule("../../../src/lib/env.mjs", () => ({
  default: (key, fallback) => values[key] ?? fallback,
}));
jest.unstable_mockModule("../../../src/lib/values.mjs", () => ({ repoRoot: "/repo" }));
const { default: createCandidateConfig } =
  await import("../../../src/package-build/candidate/config.mjs");

test("assembles validated settings, paths, and mounts", () => {
  const config = createCandidateConfig();
  expect(config).toMatchObject({
    format: "deb",
    builderImage: "eliware/glusterfs-ubuntu-noble-package-builder:local",
    builderDockerfile: "/repo/containers/ubuntu-noble-builder.Dockerfile",
    packageDir: "/candidate/deb/ubuntu/noble/amd64/1",
    cacheDir: "/var/lib/eliware/glusterfs-packaging/ccaches/ubuntu",
    checkoutDir: "/var/lib/eliware/glusterfs-packaging/checkouts/rolling",
  });
  expect(config.buildMounts).toContain("type=bind,src=/candidate,dst=/candidate");
});
