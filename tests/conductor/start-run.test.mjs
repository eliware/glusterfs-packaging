import { test, expect, jest } from "@jest/globals";
import startConductorRun from "../../src/conductor/start-run.mjs";

const setup = (overrides = {}) => ({
  compactTimestamp: () => "20260101",
  randomUUID: () => "12345678-abcd",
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
  const result = await startConductorRun(input);
  expect(result).toMatchObject({
    runId: "20260101-12345678",
    localStatus: "status",
    previous: { checkpoints: {}, runs: [] },
  });
  expect(input.mkdir).toHaveBeenCalledWith(expect.stringContaining("20260101-12345678"), {
    recursive: true,
  });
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
