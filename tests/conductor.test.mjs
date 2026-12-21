import { test, expect, jest } from "@jest/globals";
import { assertScriptParses } from "../test-fixtures/script-test.mjs";
import readSource from "../test-fixtures/read-source.mjs";
import runConductor from "../src/conductor.mjs";

const createDependencies = (overrides = {}) => {
  const options = {
    dryRun: true,
    force: false,
    helpRequested: false,
    config: {
      repositoryCommitScript: "commit.mjs",
      lockDir: "lock",
      skipPublication: false,
      stateFile: "state.json",
      stateRoot: "state",
    },
  };
  const runtime = {
    log: jest.fn(),
    notifyFailure: jest.fn(),
    withLocalStageLock: jest.fn(),
    NoOpRun: class NoOpRun extends Error {},
    retryUpstream: jest.fn(),
  };
  return {
    processObject: { argv: ["node", "bin/conductor.mjs"], pid: 10, kill: jest.fn(), env: {} },
    consoleObject: { log: jest.fn() },
    readConductorOptions: jest.fn(() => options),
    createConductorRuntime: jest.fn(() => runtime),
    mkdir: jest.fn(async () => {}),
    acquireRunLock: jest.fn(async () => {}),
    resolveRunContext: jest.fn(async () => ({
      runContext: { statusDirectory: "status", conductorStatus: {} },
      resolvedInputs: {
        inputs: {},
        lanes: [],
        baseImageReference: jest.fn(),
        baseDigest: jest.fn(),
      },
    })),
    createLaneExecution: jest.fn(() => ({
      laneContext: { publishedPackageRoot: "packages" },
      runLane: jest.fn(),
      publicationQueue: jest.fn(async () => {}),
      publicationErrors: [],
      stageCheckpoints: new Map(),
    })),
    executeRunWorkflow: jest.fn(async () => ({
      completedSuccessfully: true,
      publicationReady: true,
    })),
    handleRunFailure: jest.fn(async () => ({ completedNoOp: false })),
    cleanupConductorRun: jest.fn(async () => {}),
    ...overrides,
  };
};

test("conductor.mjs parses without executing runtime side effects", async () => {
  await assertScriptParses("src/conductor.mjs");
});

test("failure provenance helper receives its package candidate explicitly", async () => {
  const source = await readSource("src/conductor/write/image/failure-provenance.mjs");
  expect(source).toContain("packageCandidate,");
  expect(source).toContain("package_candidate: packageCandidate");
});

test("keeps RPM signing after local smoke-2", async () => {
  const source = await readSource("src/conductor/run/lane.mjs");
  expect(source.indexOf("context.runLanePackage(lane, context)")).toBeGreaterThanOrEqual(0);
  expect(source.indexOf("context.runLaneImages({")).toBeGreaterThanOrEqual(0);
  expect(source.indexOf("context.runLanePackage(lane, context)")).toBeLessThan(
    source.indexOf("context.runLaneImages({"),
  );
});

test("runs the conductor workflow and cleans up after success", async () => {
  const dependencies = createDependencies();
  await runConductor(dependencies);
  expect(dependencies.acquireRunLock).toHaveBeenCalledTimes(1);
  expect(dependencies.resolveRunContext).toHaveBeenCalledTimes(1);
  expect(dependencies.executeRunWorkflow).toHaveBeenCalledTimes(1);
  expect(dependencies.cleanupConductorRun).toHaveBeenCalledWith(
    expect.objectContaining({ completedSuccessfully: true, statusDirectory: "status" }),
  );
});

test("handles no-op failures and cleans up", async () => {
  const dependencies = createDependencies({
    resolveRunContext: async () => {
      throw new Error("no-op");
    },
    handleRunFailure: async () => ({ completedNoOp: true }),
  });
  await runConductor(dependencies);
  expect(dependencies.cleanupConductorRun).toHaveBeenCalledWith(
    expect.objectContaining({ completedNoOp: true }),
  );
});

test("rethrows unhandled failures after cleanup", async () => {
  const error = new Error("fatal");
  const dependencies = createDependencies({
    resolveRunContext: async () => {
      throw error;
    },
    handleRunFailure: async () => ({ completedNoOp: false, unhandled: error }),
  });
  await expect(runConductor(dependencies)).rejects.toBe(error);
  expect(dependencies.cleanupConductorRun).toHaveBeenCalledTimes(1);
});

test("prints help and exits before setup", async () => {
  const exit = jest.fn();
  const dependencies = createDependencies({
    readConductorOptions: () => ({ helpRequested: true }),
    processObject: { argv: [], exit },
  });
  await runConductor(dependencies);
  expect(dependencies.consoleObject.log).toHaveBeenCalled();
  expect(exit).toHaveBeenCalledWith(0);
  expect(dependencies.acquireRunLock).not.toHaveBeenCalled();
});
