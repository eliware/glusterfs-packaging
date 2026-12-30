import { test, expect, jest } from "@jest/globals";
import { assertScriptParses } from "../test-fixtures/script-test.mjs";
import runConductor from "../src/conductor.mjs";

const createDependencies = (overrides = {}) => {
  const { options: optionOverrides, ...dependencyOverrides } = overrides;
  const options = {
    dryRun: false,
    force: false,
    helpRequested: false,
    config: {
      repositoryCommitScript: "commit.mjs",
      lockDir: "lock",
      skipPublication: false,
      stateFile: "state.json",
      stateRoot: "state",
      smokeResultRoot: "smoke-results",
    },
    ...optionOverrides,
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
    verifyStorage: jest.fn(),
    readConductorOptions: jest.fn(() => options),
    createConductorRuntime: jest.fn(() => runtime),
    mkdir: jest.fn(async () => {}),
    readFile: jest.fn(async () => "service-token"),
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
    loadBuildWorkers: jest.fn(async () => []),
    createBuildWorkerRequest: jest.fn(async () => jest.fn()),
    reserveBuildWorker: jest.fn(async () => {}),
    ...dependencyOverrides,
  };
};

test("conductor.mjs parses without executing runtime side effects", async () => {
  await assertScriptParses("src/conductor.mjs");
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

test("does not create state, locks, or leases during a dry run", async () => {
  const processObject = {
    argv: ["node", "bin/conductor.mjs"],
    pid: 10,
    kill: jest.fn(),
    env: { CONDUCTOR_TRACE_LOG: "/prior/trace.jsonl" },
  };
  const dependencies = createDependencies({
    options: { dryRun: true },
    processObject,
    acquireConductorLease: jest.fn(),
  });
  await runConductor(dependencies);
  expect(dependencies.mkdir).not.toHaveBeenCalled();
  expect(dependencies.acquireRunLock).not.toHaveBeenCalled();
  expect(dependencies.acquireConductorLease).not.toHaveBeenCalled();
  expect(dependencies.cleanupConductorRun).toHaveBeenCalledWith(
    expect.objectContaining({ lockDir: "" }),
  );
  expect(processObject.env.CONDUCTOR_TRACE_LOG).toBe("/prior/trace.jsonl");
});

test("clears a temporary dry-run trace setting that did not exist before the run", async () => {
  const processObject = {
    argv: ["node", "bin/conductor.mjs"],
    pid: 10,
    kill: jest.fn(),
    env: {},
  };
  await runConductor(createDependencies({ options: { dryRun: true }, processObject }));
  expect(processObject.env).not.toHaveProperty("CONDUCTOR_TRACE_LOG");
});

test("suppresses external notifications when a dry-run guard fails", async () => {
  const notifyConductor = jest.fn();
  const handleRunFailure = jest.fn(async ({ notifyFailure, notifyConductor: notify }) => {
    await notifyFailure("failure", new Error("failure"));
    await notify({ title: "failure" });
    return { completedNoOp: false };
  });
  const dependencies = createDependencies({
    options: { dryRun: true },
    notifyConductor,
    resolveRunContext: async () => {
      throw new Error("guard failed");
    },
    handleRunFailure,
  });
  await runConductor(dependencies);
  expect(notifyConductor).not.toHaveBeenCalled();
});

test("holds and releases a Kubernetes Lease during a cluster run", async () => {
  let acquiredController;
  const lease = { release: jest.fn(async () => {}), verify: jest.fn(async () => {}) };
  const request = jest.fn();
  const dependencies = createDependencies({
    env: jest.fn((name, fallback) => (name === "KUBERNETES_SERVICE_HOST" ? "10.0.0.1" : fallback)),
    readFile: jest.fn(async () => "service-token"),
    createKubernetesClient: jest.fn(() => request),
    acquireKubernetesLease: jest.fn(async ({ controller }) => {
      acquiredController = controller;
      return { ...lease, signal: controller.signal };
    }),
    validateConductorRoots: jest.fn(async () => {}),
  });
  await runConductor(dependencies);
  expect(dependencies.createKubernetesClient).toHaveBeenCalledWith({
    apiRoot: "https://10.0.0.1:443",
    token: "service-token",
  });
  expect(dependencies.acquireKubernetesLease).toHaveBeenCalledWith(
    expect.objectContaining({ request, namespace: "default", name: "gluster-packaging-conductor" }),
  );
  expect(dependencies.createLaneExecution.mock.calls[0][0].runtime.signal).toBe(
    acquiredController.signal,
  );
  expect(lease.release).toHaveBeenCalledTimes(1);
  expect(lease.verify).toHaveBeenCalledTimes(1);
  expect(dependencies.validateConductorRoots).toHaveBeenCalledWith(
    expect.objectContaining({ smokeResults: "smoke-results" }),
  );
});

test("loads shared workers and passes their Lease runtime into lane execution", async () => {
  const workers = [{ id: "buildkit-a", maxAttempts: 2, retryDelayMs: 10 }];
  const request = jest.fn();
  const reservation = jest.fn(async () => ({ id: "buildkit-a" }));
  const dependencies = createDependencies({
    processObject: {
      argv: ["node", "bin/conductor.mjs"],
      pid: 10,
      kill: jest.fn(),
      env: { CONDUCTOR_BUILD_WORKERS_CONFIG_FILE: "/config/workers.json" },
    },
    loadBuildWorkers: jest.fn(async () => workers),
    createBuildWorkerRequest: jest.fn(async () => request),
    reserveBuildWorker: reservation,
  });
  await runConductor(dependencies);
  expect(dependencies.loadBuildWorkers).toHaveBeenCalledWith(
    expect.objectContaining({ environment: dependencies.processObject.env }),
  );
  expect(dependencies.createBuildWorkerRequest).toHaveBeenCalledTimes(1);
  const { dependencies: laneDependencies } = dependencies.createLaneExecution.mock.calls[0][0];
  expect(laneDependencies).toMatchObject({ buildWorkers: workers, buildWorkerRequest: request });
  expect(laneDependencies.reserveBuildWorker).toBe(reservation);
});

test("validates worker configuration during a dry run without creating a Lease client", async () => {
  const workers = [{ id: "buildkit-a" }];
  const dependencies = createDependencies({
    options: { dryRun: true },
    loadBuildWorkers: jest.fn(async () => workers),
  });
  await runConductor(dependencies);
  expect(dependencies.loadBuildWorkers).toHaveBeenCalledTimes(1);
  expect(dependencies.createBuildWorkerRequest).not.toHaveBeenCalled();
  expect(dependencies.createLaneExecution.mock.calls[0][0].dependencies.buildWorkers).toBe(workers);
});

test("loads worker configuration when the process has no environment object", async () => {
  const dependencies = createDependencies({
    processObject: { argv: ["node", "bin/conductor.mjs"], pid: 10, kill: jest.fn() },
  });
  await runConductor(dependencies);
  expect(dependencies.loadBuildWorkers).toHaveBeenCalledWith({
    environment: {},
    readFile: dependencies.readFile,
  });
});

test("stops before lane work when the conductor Lease is already lost", async () => {
  const dependencies = createDependencies({
    acquireConductorLease: jest.fn(async ({ controller }) => {
      controller.abort(new Error("Lease ownership lost"));
      return { release: jest.fn(async () => {}) };
    }),
    handleRunFailure: jest.fn(async () => ({ completedNoOp: false })),
  });
  await runConductor(dependencies);
  expect(dependencies.resolveRunContext).not.toHaveBeenCalled();
  expect(dependencies.executeRunWorkflow).not.toHaveBeenCalled();
  expect(dependencies.handleRunFailure).toHaveBeenCalledWith(
    expect.objectContaining({
      error: expect.objectContaining({ message: "Lease ownership lost" }),
    }),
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

test("defers the report until the commit succeeds", async () => {
  const notifyConductor = jest.fn();
  const message = { report: { cardUrl: "url" } };
  const input = createDependencies({
    notifyConductor,
    executeRunWorkflow: async ({ services }) => {
      await services.notifyConductor({ status: "failure" });
      await services.notifyConductor(message);
      expect(notifyConductor).toHaveBeenCalledTimes(1);
      return { publicationReady: true };
    },
    cleanupConductorRun: async ({ announce }) => announce(),
  });
  await runConductor(input);
  expect(notifyConductor).toHaveBeenLastCalledWith(message);
});
test("skips an absent report", async () => {
  await runConductor(
    createDependencies({ cleanupConductorRun: async ({ announce }) => announce() }),
  );
});

test("uses the launcher controller to stop the active run", async () => {
  const shutdown = new AbortController();
  const deps = createDependencies({ shutdown });
  await runConductor(deps);
  expect(deps.executeRunWorkflow.mock.calls[0][0].runtime.signal).toBe(shutdown.signal);
});
