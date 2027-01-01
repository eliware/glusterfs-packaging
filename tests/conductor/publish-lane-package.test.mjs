import { test, expect, jest } from "@jest/globals";
import publishLanePackage from "../../src/conductor/publish-lane-package.mjs";

jest.useFakeTimers();
jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
const base = (overrides = {}) => ({
  verifyStorage: jest.fn(),
  lane: { id: "lane1", channel: "stable", version: "1", format: "deb", sourceCommit: "abc" },
  candidate: "/candidate",
  dryRun: false,
  skipPublication: false,
  packageCheckpoint: null,
  packageRecord: { candidate_id: "c1" },
  checkpoint: { package_candidate: { status: "pending" } },
  repoRoot: "/repo",
  enqueuePublication: async (_label, run) => run(),
  mkdir: async () => {},
  runInteractive: async () => {},
  appendFile: async () => {},
  log: jest.fn(),
  saveStageCheckpoint: jest.fn(async () => {}),
  notifyConductor: jest.fn(async () => {}),
  ...overrides,
});

test("publishes a package and saves its checkpoint", async () => {
  const input = base();
  const result = await publishLanePackage(input);
  expect(result).toMatchObject({ package: { candidate_id: "c1" } });
  expect(result).not.toHaveProperty("package_candidate");
  expect(input.notifyConductor).toHaveBeenCalled();
});

test("records the RPM metadata digest after publication signs the repository", async () => {
  const input = base({
    lane: { id: "rpm", format: "rpm", channel: "stable", version: "1", sourceCommit: "abc" },
    runInteractive: jest.fn(async () => {}),
    run: jest.fn(async () => ({ stdout: "signedhash metadata" })),
  });
  const result = await publishLanePackage(input);
  expect(input.runInteractive.mock.invocationCallOrder[0]).toBeLessThan(
    input.run.mock.invocationCallOrder[0],
  );
  expect(input.run).toHaveBeenCalledWith("sha256sum", [expect.stringContaining("repomd.xml")], {
    capture: true,
  });
  expect(result.package.rpm_metadata_sha256).toBe("signedhash");
});

test("records publication errors and rethrows them", async () => {
  const appendFile = jest.fn(async () => {});
  const error = Object.assign(new Error("publish failed"), {
    code: 1,
    command: "node",
    args: ["publish"],
  });
  await expect(
    publishLanePackage(
      base({
        runInteractive: async () => {
          throw error;
        },
        appendFile,
      }),
    ),
  ).rejects.toBe(error);
  expect(appendFile).toHaveBeenCalled();
});

test("continues when publication log writing fails", async () => {
  const error = new Error("disk full");
  await expect(
    publishLanePackage(
      base({
        runInteractive: async () => {
          throw new Error("publish failed");
        },
        appendFile: async () => {
          throw error;
        },
      }),
    ),
  ).rejects.toThrow("publish failed");
});

test("skips publication for dry runs and existing package checkpoints", async () => {
  const log = jest.fn();
  await publishLanePackage(base({ dryRun: true, packageRecord: null, log }));
  expect(log).toHaveBeenCalledWith("lane1: publication skipped", "dry-run");
  log.mockClear();
  await publishLanePackage(
    base({ candidate: undefined, packageCheckpoint: {}, packageRecord: null, log }),
  );
  expect(log).not.toHaveBeenCalled();
});

test("logs when publication is disabled without a package checkpoint", async () => {
  const log = jest.fn();
  const checkpoint = { package_candidate: { status: "pending" } };
  await expect(
    publishLanePackage(
      base({
        skipPublication: true,
        packageRecord: null,
        packageCheckpoint: null,
        checkpoint,
        log,
      }),
    ),
  ).resolves.toBe(checkpoint);
  expect(log).toHaveBeenCalledWith("lane1: publication skipped", "no-publish");
});

test("reads direct RPM metadata from the signed root", async () => {
  const input = base({
    lane: { id: "epel10-stable", format: "rpm", sourceCommit: "abc" },
    packageRecord: { build: { build: { provider: "kubernetes" } } },
    run: jest.fn(async () => ({ stdout: "hash" })),
  });
  await publishLanePackage(input);
  expect(input.run).toHaveBeenCalledWith("sha256sum", ["/candidate/repodata/repomd.xml"], {
    capture: true,
  });
});

test("checks storage inside the publication queue before opening logs", async () => {
  const input = base({ verifyStorage: undefined, mkdir: jest.fn(), runInteractive: jest.fn() });
  const previous = process.env;
  try {
    process.env = {};
    await expect(publishLanePackage(input)).rejects.toThrow("GLUSTER_EXPECTED_SOURCE");
    expect(input.mkdir).not.toHaveBeenCalled();
    expect(input.runInteractive).not.toHaveBeenCalled();
    expect(input.saveStageCheckpoint).not.toHaveBeenCalled();
  } finally {
    process.env = previous;
  }
});

test("does not require a storage probe for a dry run without publication", async () => {
  const input = base({ dryRun: true });
  await publishLanePackage(input);
  expect(input.verifyStorage).not.toHaveBeenCalled();
});
