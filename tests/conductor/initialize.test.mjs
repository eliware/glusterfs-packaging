import { expect, jest, test } from "@jest/globals";
import initializeConductor from "../../src/conductor/initialize.mjs";

const setup = (dryRun) => {
  const dependencies = {
    verifyStorage: jest.fn(),
    validateConductorRoots: jest.fn(async () => {}),
    createConductorRuntime: jest.fn(() => ({ log: jest.fn() })),
    mkdir: jest.fn(async () => {}),
    acquireRunLock: jest.fn(async () => {}),
    processObject: { pid: 42, kill: jest.fn() },
  };
  const options = {
    dryRun,
    config: {
      lockDir: "/state/lock",
      stateRoot: "/state",
      workspaceRoot: "/work",
      logRoot: "/logs",
      scratchRoot: "/scratch",
      publicationRoot: "/staging",
      liveRoot: "/live",
    },
  };
  return { dependencies, options };
};

test("validates read-only roots and skips state, lock, and lease setup for dry runs", async () => {
  const input = setup(true);
  await expect(initializeConductor(input)).resolves.toMatchObject({ runLockAcquired: false });
  expect(input.dependencies.validateConductorRoots).toHaveBeenCalledWith({
    workspace: "/work",
    state: "/state",
    logs: "/logs",
    scratch: "/scratch",
    ram: "/workspace",
    stable: "/lanes/epel10-stable",
    rolling: "/lanes/epel10-rolling",
    staging: "/staging",
    live: "/live",
  });
  expect(input.dependencies.mkdir).not.toHaveBeenCalled();
  expect(input.dependencies.acquireRunLock).not.toHaveBeenCalled();
});

test("creates conductor state and acquires the run lock for wet runs", async () => {
  const input = setup(false);
  await expect(initializeConductor(input)).resolves.toMatchObject({ runLockAcquired: true });
  expect(input.dependencies.mkdir).toHaveBeenCalledWith("/state", { recursive: true });
  expect(input.dependencies.acquireRunLock).toHaveBeenCalledWith(
    expect.objectContaining({ lockDir: "/state/lock", pid: 42 }),
  );
});
