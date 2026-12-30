import { expect, test } from "@jest/globals";
import path from "node:path";
import { jest as candidateWorkflowJest } from "@jest/globals";
candidateWorkflowJest.spyOn(console, "log").mockImplementation(() => {});

const fs = {
  mkdir: candidateWorkflowJest.fn(async () => {}),
  readFile: candidateWorkflowJest.fn(async () => JSON.stringify({ status: "passed" })),
  readdir: candidateWorkflowJest.fn(async () => ["glusterfs.rpm"]),
  writeFile: candidateWorkflowJest.fn(async () => {}),
};
const run = candidateWorkflowJest.fn(async () => ({ stdout: "sha256sum glusterfs.rpm\n" }));
const runInteractive = candidateWorkflowJest.fn(async () => {});
candidateWorkflowJest.unstable_mockModule("node:fs/promises", () => fs);
candidateWorkflowJest.unstable_mockModule("../../../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    env: (name, fallback = "") => process.env[name] ?? fallback,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["repoRoot"],
}));
candidateWorkflowJest.unstable_mockModule("../../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: (name, fallback = "") => process.env[name] ?? fallback,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["env"],
}));
candidateWorkflowJest.unstable_mockModule("../../../src/lib/run.mjs", () => ({
  default: (() => ({
    env: (name, fallback = "") => process.env[name] ?? fallback,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["run"],
}));
candidateWorkflowJest.unstable_mockModule("../../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({
    env: (name, fallback = "") => process.env[name] ?? fallback,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["runInteractive"],
}));

Object.assign(process.env, {
  PACKAGE_FORMAT: "rpm",
  CANDIDATE_DIR: "/candidate",
  WORKSPACE_DIR: "/workspace/lane",
  TARGET_OS: "epel10",
  GLUSTER_VERSION: "11.2",
  PACKAGE_VERSION: "11.2-1",
  CHANNEL: "stable",
  SOURCE_REF: "v11.2",
  SOURCE_COMMIT: "abcdef123456",
  CONDUCTOR_RUN_ID: "run-1",
  CANDIDATE_ID: "epel10-stable-11.2",
  CONTAINER_RUNTIME: "docker",
});
await import("../../../bin/build-local-package-candidate.mjs?format=rpm");
const rpmCalls = [...runInteractive.mock.calls];

runInteractive.mockClear();
run.mockClear();
fs.readFile.mockClear();
fs.writeFile.mockClear();
fs.readdir.mockResolvedValue([]);
Object.assign(process.env, {
  PACKAGE_FORMAT: "deb",
  TARGET_OS: "debian",
  DEB_SUITE: "bookworm",
  PACKAGE_VERSION: "11.2-5eliware1",
  CANDIDATE_ID: "debian-stable-11.2",
});
await import("../../../bin/build-local-package-candidate.mjs?format=deb");
const debCalls = [...runInteractive.mock.calls];

test("builds RPM candidates in RAM and smoke-tests them in Docker", () => {
  expect(rpmCalls).toEqual(
    expect.arrayContaining([
      expect.arrayContaining(["createrepo_c", ["--update", path.join("/candidate", "rpm")]]),
    ]),
  );
  const build = rpmCalls.find(
    ([command, args]) =>
      command === "docker" && args.includes("/packaging/bin/build-ram-package.mjs"),
  );
  expect(build[1]).toEqual(
    expect.arrayContaining([
      "--tmpfs",
      "/workspace:rw,exec,size=10g",
      "CCACHE_DIR=/workspace/ccache",
      `type=bind,src=${path.join("/var/lib/eliware/glusterfs-packaging", "ccaches", "rhel")},dst=/cache-disk`,
      `type=bind,src=${path.join("/var/lib/eliware/glusterfs-packaging", "checkouts", "stable")},dst=/checkout`,
    ]),
  );
  const smoke = rpmCalls.find(
    ([command, args]) =>
      command === "docker" && args.includes("/packaging/bin/smoke-installed-package.mjs"),
  );
  expect(smoke[1]).toEqual(
    expect.arrayContaining([
      "--device=/dev/fuse",
      "--cap-drop=ALL",
      "eliware/glusterfs-el10-package-builder:local",
      "/packaging/bin/smoke-installed-package.mjs",
    ]),
  );
});

test("builds, smoke-tests, and indexes Debian candidates in local Docker", () => {
  const dockerCalls = debCalls.filter(([command]) => command === "docker");
  expect(dockerCalls).toHaveLength(4);
  expect(dockerCalls[1][1]).toEqual(
    expect.arrayContaining([
      "--entrypoint",
      "/host-node",
      "TARGET_OS=debian",
      "SOURCE_COMMIT=abcdef123456",
      "/packaging/bin/build-ram-package.mjs",
      "/workspace:rw,exec,size=10g",
      "OUTPUT_DIR=/candidate/deb/debian/bookworm/amd64/11.2",
      `type=bind,src=${path.join("/var/lib/eliware/glusterfs-packaging", "ccaches", "debian")},dst=/cache-disk`,
    ]),
  );
  expect(dockerCalls[3][1]).toEqual(
    expect.arrayContaining([
      "--device=/dev/fuse",
      "--cap-drop=ALL",
      "/packaging/bin/smoke-installed-package.mjs",
    ]),
  );
  expect(dockerCalls[2][1]).toEqual(
    expect.arrayContaining(["/packaging/bin/make-apt-repository.mjs", "stable", "amd64"]),
  );
});

test("selects the Ubuntu configuration and honors local settings", async () => {
  const { default: config } = await import("../../../src/package-build/candidate/workflow.mjs");
  Object.assign(process.env, {
    TARGET_OS: "ubuntu",
    DEB_SUITE: "noble",
    JOBS: "4",
    SMOKE_NETWORK: "local",
  });
  expect(config()).toMatchObject({
    buildConfig: "config/ubuntu-noble-amd64.env",
    jobs: "4",
    smokeNetwork: "local",
  });
});
