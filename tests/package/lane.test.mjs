import { jest, test, expect, afterEach } from "@jest/globals";

const exists = jest.fn(async () => false);
const env = jest.fn((_name, fallback) => fallback);
const waitForCandidate = jest.fn(async () => ({ files: ["package.rpm"] }));
const targets = jest.fn(() => ["linux-a", "linux-b"]);
const passed = jest.fn((record, target) => record.targets?.includes(target) || false);
const merge = jest.fn((_lane, prior, results) => [...prior, ...results]);
const runTarget = jest.fn(async ({ target_os, onResult }) => {
  await onResult(target_os);
  return { target_os, passed: true };
});
const signCandidate = jest.fn(async () => false);
jest.unstable_mockModule("../../src/sign/package-candidate.mjs", () => ({
  default: signCandidate,
}));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({ env, exists }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/exists.mjs", () => ({
  default: (() => ({ env, exists }))()["exists"],
}));
jest.unstable_mockModule("../../src/candidate-readiness/wait.mjs", () => ({
  default: (() => ({ waitForCandidate }))()["waitForCandidate"],
}));
jest.unstable_mockModule("../../src/package/validation/targets.mjs", () => ({
  default: (() => ({
    mergePackageSmoke2Records: merge,
    packageSmoke2Passed: passed,
    packageSmoke2Targets: targets,
  }))()["packageSmoke2Targets"],
}));
jest.unstable_mockModule("../../src/package/validation/passed.mjs", () => ({
  default: (() => ({
    mergePackageSmoke2Records: merge,
    packageSmoke2Passed: passed,
    packageSmoke2Targets: targets,
  }))()["packageSmoke2Passed"],
}));
jest.unstable_mockModule("../../src/package/validation/merge/smoke2-records.mjs", () => ({
  default: (() => ({
    mergePackageSmoke2Records: merge,
    packageSmoke2Passed: passed,
    packageSmoke2Targets: targets,
  }))()["mergePackageSmoke2Records"],
}));
jest.unstable_mockModule("../../src/package/lane-target.mjs", () => ({ default: runTarget }));
const { default: runPackageSmoke2 } = await import("../../src/package/lane.mjs");

const rpmLane = { id: "epel10-stable", format: "rpm", distribution: "epel10" };
const debLane = {
  id: "debian-stable",
  format: "deb",
  distribution: "debian",
  suite: "bookworm",
  version: "12.3",
};

afterEach(() => {
  exists.mockReset().mockResolvedValue(false);
  env.mockClear();
  waitForCandidate.mockReset().mockResolvedValue({ files: ["package.rpm"] });
  targets.mockClear();
  passed.mockClear();
  merge.mockClear();
  runTarget.mockClear();
  signCandidate.mockReset().mockResolvedValue(false);
});

test("dry runs list each target without checking package files", async () => {
  await expect(
    runPackageSmoke2({
      lane: rpmLane,
      packageRoot: "/unused",
      smokeWorkspace: "/unused",
      dryRun: true,
    }),
  ).resolves.toEqual([
    {
      target_os: "linux-a",
      validation: {
        dry_run: true,
        distributions: [{ id: "linux-a", package_core: { status: "passed" } }],
      },
    },
    {
      target_os: "linux-b",
      validation: {
        dry_run: true,
        distributions: [{ id: "linux-b", package_core: { status: "passed" } }],
      },
    },
  ]);
  expect(exists).not.toHaveBeenCalled();
});

test("rejects a missing package directory", async () => {
  await expect(
    runPackageSmoke2({
      lane: rpmLane,
      packageRoot: "/packages/missing",
      smokeWorkspace: "/workspace",
    }),
  ).rejects.toThrow("epel10-stable: package directory for smoke-2 is missing");
  expect(exists).toHaveBeenCalledWith("/packages/missing");
});

test("skips targets with passing prior records and merges an empty result", async () => {
  exists.mockResolvedValue(true);
  const log = jest.fn();
  const priorRecords = [{ targets: ["linux-a", "linux-b"] }];
  await expect(
    runPackageSmoke2({
      lane: rpmLane,
      packageRoot: "/packages/rpm",
      smokeWorkspace: "/workspace",
      priorRecords,
      log,
    }),
  ).resolves.toEqual(priorRecords);
  expect(runTarget).not.toHaveBeenCalled();
  expect(merge).toHaveBeenCalledWith(rpmLane, priorRecords, []);
  expect(log).toHaveBeenCalledWith("epel10-stable: smoke-2 passed", "");
});

test("waits for RPM candidate visibility and runs pending targets", async () => {
  exists.mockResolvedValue(true);
  const log = jest.fn();
  const onResult = jest.fn();
  const result = await runPackageSmoke2({
    lane: rpmLane,
    packageRoot: "/packages",
    candidateRoot: "/candidate",
    smokeWorkspace: "/workspace",
    priorRecords: [{ targets: ["linux-a"] }],
    onResult,
    dryRun: false,
    localStatus: jest.fn(),
    withLocalStageLock: jest.fn(),
    log,
    repoRoot: "/repo",
    runId: "run-1",
  });
  expect(exists).toHaveBeenCalledWith(expect.stringMatching(/packages.+rpm$/));
  expect(waitForCandidate).toHaveBeenCalledWith(
    expect.objectContaining({
      candidateDir: "/candidate",
      packageDir: expect.stringMatching(/packages.+rpm$/),
    }),
  );
  expect(runTarget).toHaveBeenCalledTimes(1);
  expect(runTarget).toHaveBeenCalledWith(
    expect.objectContaining({ target_os: "linux-b", candidateRoot: "/candidate", onResult }),
  );
  expect(onResult).toHaveBeenCalledWith("linux-b");
  expect(result).toEqual([{ targets: ["linux-a"] }, { target_os: "linux-b", passed: true }]);
  expect(log).toHaveBeenCalledWith("epel10-stable: candidate visibility verified", "1 files");
});

test("resolves Debian candidate and non-candidate package locations", async () => {
  exists.mockResolvedValue(true);
  const log = jest.fn();
  await runPackageSmoke2({
    lane: debLane,
    packageRoot: "/packages/debian",
    smokeWorkspace: "/workspace",
    log,
  });
  expect(exists).toHaveBeenCalledWith("/packages/debian");
  await runPackageSmoke2({
    lane: debLane,
    packageRoot: "/packages",
    candidateRoot: "/candidate",
    smokeWorkspace: "/workspace",
    log,
  });
  expect(exists).toHaveBeenLastCalledWith(
    expect.stringMatching(/packages.+deb.+debian.+bookworm.+amd64.+12.3$/),
  );
});

test("reruns smoke targets when a candidate has just been signed", async () => {
  exists.mockResolvedValue(true);
  signCandidate.mockResolvedValue(true);
  await runPackageSmoke2({
    lane: rpmLane,
    packageRoot: "/packages",
    candidateRoot: "/candidate",
    smokeWorkspace: "/workspace",
    priorRecords: [{ targets: ["linux-a", "linux-b"] }],
    onResult: jest.fn(),
    log: jest.fn(),
  });
  expect(runTarget).toHaveBeenCalledTimes(2);
});
