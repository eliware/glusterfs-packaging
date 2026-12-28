import { expect, jest, test } from "@jest/globals";
import createBuildWorkerRuntime from "../../../src/conductor/workers/runtime.mjs";

const input = (dryRun, workers) => {
  const request = jest.fn();
  const loadBuildWorkers = jest.fn(async () => workers);
  const createBuildWorkerRequest = jest.fn(async () => request);
  const createKubernetesClient = jest.fn();
  const readFile = jest.fn();
  return {
    request,
    loadBuildWorkers,
    createBuildWorkerRequest,
    createKubernetesClient,
    readFile,
    promise: createBuildWorkerRuntime({
      dryRun,
      environment: { mode: "test" },
      readFile,
      loadBuildWorkers,
      createBuildWorkerRequest,
      createKubernetesClient,
    }),
  };
};

test("loads worker configuration and creates an API client for live worker use", async () => {
  const workers = [{ id: "worker-a" }];
  const setup = input(false, workers);
  await expect(setup.promise).resolves.toEqual({ workers, request: setup.request });
  expect(setup.loadBuildWorkers).toHaveBeenCalledWith({
    environment: { mode: "test" },
    readFile: setup.readFile,
  });
  expect(setup.createBuildWorkerRequest).toHaveBeenCalledWith({
    environment: { mode: "test" },
    readFile: setup.readFile,
    createKubernetesClient: setup.createKubernetesClient,
  });
});

test("validates workers during dry runs without preparing a Lease client", async () => {
  const setup = input(true, [{ id: "worker-a" }]);
  await expect(setup.promise).resolves.toEqual({ workers: [{ id: "worker-a" }], request: null });
  expect(setup.createBuildWorkerRequest).not.toHaveBeenCalled();
});

test("does not create a Lease client when there are no workers", async () => {
  const setup = input(false, []);
  await expect(setup.promise).resolves.toEqual({ workers: [], request: null });
  expect(setup.createBuildWorkerRequest).not.toHaveBeenCalled();
});
