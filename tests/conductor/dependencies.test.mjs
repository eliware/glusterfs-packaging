import { test, expect } from "@jest/globals";
import createConductorDependencies from "../../src/conductor/dependencies.mjs";

test("provides process and conductor collaborators", () => {
  const dependencies = createConductorDependencies();
  expect(dependencies.processObject).toBe(process);
  expect(dependencies.consoleObject).toBe(console);
  expect(dependencies).toMatchObject({
    readConductorOptions: expect.any(Function),
    createConductorRuntime: expect.any(Function),
    resolveRunContext: expect.any(Function),
    createLaneExecution: expect.any(Function),
    executeRunWorkflow: expect.any(Function),
    cleanupConductorRun: expect.any(Function),
  });
});
