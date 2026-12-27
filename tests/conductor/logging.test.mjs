import { test, expect, jest } from "@jest/globals";

const lifecycle = { localStatus: jest.fn(), start: jest.fn(), stop: jest.fn() };
const createConductorStatusLifecycle = jest.fn(() => lifecycle);
jest.unstable_mockModule("../../src/conductor/status/lifecycle.mjs", () => ({
  default: createConductorStatusLifecycle,
}));
const { default: createConductorStatus } = await import("../../src/conductor/logging.mjs");

test("constructs the conductor status interface through its lifecycle", () => {
  const options = { directory: "/status", runId: "run-1", log: jest.fn() };
  const dependencies = { createReporter: jest.fn() };
  expect(createConductorStatus(options, dependencies)).toBe(lifecycle);
  expect(createConductorStatusLifecycle).toHaveBeenCalledWith(options, dependencies);
});
