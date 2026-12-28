import { expect, jest, test } from "@jest/globals";
import createLaneDependencies from "../../../src/conductor/create-lane/dependencies.mjs";

test("passes worker Lease services and conductor dependencies to lane execution", () => {
  const dependencies = {
    acquireKubernetesLease: jest.fn(),
    createReservationId: jest.fn(),
    reserveBuildWorker: jest.fn(),
    atomicWrite: jest.fn(),
    env: jest.fn(),
    exists: jest.fn(),
    readFile: jest.fn(),
    readdir: jest.fn(),
    repoRoot: "/repo",
    run: jest.fn(),
    writeFile: jest.fn(),
    mkdir: jest.fn(),
    runInteractive: jest.fn(),
    rm: jest.fn(),
    appendFile: jest.fn(),
    notifyConductor: jest.fn(),
    tempDir: jest.fn(),
    assertValidationRecord: jest.fn(),
    markPublicationVerified: jest.fn(),
  };
  const buildWorkers = [{ id: "worker-a" }];
  const buildWorkerRequest = jest.fn();
  const conductorLease = { verify: jest.fn() };
  expect(
    createLaneDependencies({ dependencies, buildWorkers, buildWorkerRequest, conductorLease }),
  ).toEqual({
    ...dependencies,
    buildWorkers,
    buildWorkerRequest,
    conductorLease,
  });
});
