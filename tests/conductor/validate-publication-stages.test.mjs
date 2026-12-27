import { test, expect, jest } from "@jest/globals";
import validatePublicationStages from "../../src/conductor/validate-publication-stages.mjs";

const setup = (overrides = {}) => ({
  dryRun: false,
  skipPublication: false,
  rebuildCatalog: jest.fn(async () => {}),
  reconcileCatalog: jest.fn(async () => {}),
  validateFinalPublication: jest.fn(async () => {}),
  log: jest.fn(),
  notifyFailure: jest.fn(async () => {}),
  runId: "r1",
  ...overrides,
});

test("runs all publication validation stages", async () => {
  process.exitCode = 0;
  const input = setup();
  await expect(validatePublicationStages(input)).resolves.toBe(false);
  expect(input.rebuildCatalog).toHaveBeenCalled();
  expect(input.reconcileCatalog).toHaveBeenCalled();
  expect(input.validateFinalPublication).toHaveBeenCalled();
});

test("skips publication stages in dry runs", async () => {
  const input = setup({ dryRun: true });
  await validatePublicationStages(input);
  expect(input.rebuildCatalog).not.toHaveBeenCalled();
  expect(input.reconcileCatalog).not.toHaveBeenCalled();
});

test("runs reconciliation when publication is skipped", async () => {
  const input = setup({ skipPublication: true });
  await validatePublicationStages(input);
  expect(input.reconcileCatalog).toHaveBeenCalled();
  expect(input.validateFinalPublication).not.toHaveBeenCalled();
});

test("reports each stage failure and continues", async () => {
  process.exitCode = 0;
  const input = setup({
    rebuildCatalog: async () => {
      throw new Error("rebuild");
    },
    reconcileCatalog: async () => {
      throw new Error("reconcile");
    },
    validateFinalPublication: async () => {
      throw new Error("validate");
    },
  });
  await expect(validatePublicationStages(input)).resolves.toBe(true);
  expect(input.notifyFailure).toHaveBeenCalledTimes(3);
  expect(process.exitCode).toBe(1);
  process.exitCode = 0;
});

test("stops later publication stages after lease loss", async () => {
  const signal = { aborted: false, reason: null };
  const input = setup({
    signal,
    rebuildCatalog: jest.fn(async () => {
      signal.aborted = true;
    }),
  });

  await expect(validatePublicationStages(input)).rejects.toThrow("Conductor run was cancelled");
  expect(input.reconcileCatalog).not.toHaveBeenCalled();
  expect(input.validateFinalPublication).not.toHaveBeenCalled();

  const stopped = setup({ signal: { aborted: true, reason: null } });
  await expect(validatePublicationStages(stopped)).rejects.toThrow("Conductor run was cancelled");
  expect(stopped.rebuildCatalog).not.toHaveBeenCalled();
});
