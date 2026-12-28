import { test, expect, jest } from "@jest/globals";
import startConductorRun from "../../src/conductor/start-run.mjs";

const setup = (overrides = {}) => ({
  createRunId: () => "1234567890123",
  stateRoot: "/state",
  mkdir: jest.fn(async () => {}),
  createConductorStatus: () => ({ localStatus: "status", start: jest.fn() }),
  log: jest.fn(),
  dryRun: false,
  readFile: async () => "{}",
  readMetadata: async () => ({ checkpoints: {}, runs: [] }),
  stateFile: "/state.json",
  metadataVersion: 1,
  assertMetadataVersion: jest.fn(),
  ...overrides,
});

test("starts status reporting and reads prior state", async () => {
  const input = setup();
  const status = { localStatus: "status", start: jest.fn() };
  input.createConductorStatus = jest.fn(() => status);
  const result = await startConductorRun(input);
  expect(result).toMatchObject({
    runId: "1234567890123",
    localStatus: "status",
    previous: { checkpoints: {}, runs: [] },
  });
  expect(input.mkdir).toHaveBeenCalledWith(expect.stringContaining("1234567890123"), {
    recursive: true,
  });
  expect(input.createConductorStatus).toHaveBeenCalledWith({
    directory: result.statusDirectory,
    runId: result.runId,
    log: input.log,
  });
  expect(status.start).toHaveBeenCalledTimes(1);
  await expect(result.readJson("/input.json", {})).resolves.toEqual({});
});

test("uses default metadata and read fallbacks", async () => {
  const assertMetadataVersion = jest.fn((record) => record);
  const result = await startConductorRun(
    setup({
      dryRun: true,
      readMetadata: async () => null,
      readFile: async () => {
        throw new Error("missing");
      },
      assertMetadataVersion,
    }),
  );
  expect(assertMetadataVersion).toHaveBeenCalled();
  await expect(result.readJson("/missing", "fallback")).resolves.toBe("fallback");
});

test("does not create status files or start reporting during a dry run", async () => {
  const input = setup({ dryRun: true });
  input.createConductorStatus = jest.fn();
  const result = await startConductorRun(input);
  expect(result.statusDirectory).toBe("");
  expect(input.mkdir).not.toHaveBeenCalled();
  expect(input.createConductorStatus).not.toHaveBeenCalled();
  await expect(result.localStatus("lane", "Lane", "package").update({})).resolves.toBeUndefined();
  result.conductorStatus.start();
  result.conductorStatus.stop();
});
