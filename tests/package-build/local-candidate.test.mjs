import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import localCandidatePackageDir from "../../src/package-build/local-candidate.mjs";

jest.spyOn(console, "log").mockImplementation(() => {});

const fs = {
  mkdir: jest.fn(async () => {}),
  readFile: jest.fn(async () => JSON.stringify({ status: "passed" })),
  readdir: jest.fn(async () => ["glusterfs.rpm"]),
  writeFile: jest.fn(async () => {}),
};
const run = jest.fn(async () => ({ stdout: "sha256sum glusterfs.rpm\n" }));
const runInteractive = jest.fn(async () => {});
jest.unstable_mockModule("node:fs/promises", () => fs);
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    env: (name, fallback = "") => process.env[name] ?? fallback,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["repoRoot"],
}));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: (name, fallback = "") => process.env[name] ?? fallback,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({
  default: (() => ({
    env: (name, fallback = "") => process.env[name] ?? fallback,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["run"],
}));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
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
await import("../../bin/build-local-package-candidate.mjs?format=rpm");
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
await import("../../bin/build-local-package-candidate.mjs?format=deb");
const debCalls = [...runInteractive.mock.calls];

test("selects package output paths for both supported formats", () => {
  expect(
    localCandidatePackageDir({
      format: "rpm",
      candidateDir: "/candidate",
      distribution: "epel10",
      suite: "",
      version: "11.2",
    }),
  ).toBe(path.join("/candidate", "rpm"));
  expect(
    localCandidatePackageDir({
      format: "deb",
      candidateDir: "/candidate",
      distribution: "debian",
      suite: "bookworm",
      version: "11.2",
    }),
  ).toBe(path.join("/candidate", "deb", "debian", "bookworm", "amd64", "11.2"));
  expect(() => localCandidatePackageDir({ format: "other" })).toThrow(
    "unsupported package format: other",
  );
});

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
      "--privileged",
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
  expect(dockerCalls[2][1]).toEqual(
    expect.arrayContaining(["--privileged", "/packaging/bin/smoke-installed-package.mjs"]),
  );
  expect(dockerCalls[3][1]).toEqual(
    expect.arrayContaining(["/packaging/bin/make-apt-repository.mjs", "stable", "amd64"]),
  );
});
