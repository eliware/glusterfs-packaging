import { expect, jest, test } from "@jest/globals";
import createLaneDependencies from "../../../src/conductor/create-lane/dependencies.mjs";

test("passes the conductor Lease services and conductor dependencies to lane execution", () => {
  const dependencies = {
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
  const conductorLease = { verify: jest.fn() };
  expect(createLaneDependencies({ dependencies, conductorLease })).toEqual({
    ...dependencies,
    conductorLease,
  });
});
