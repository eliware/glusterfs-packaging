import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import loadCatalogReconciliationInputs from "../../../src/conductor/reconcile-catalog/inputs.mjs";

test("loads all stable validation inputs in order", async () => {
  const readFile = jest.fn(async (file) => JSON.stringify({ file }));
  const validations = await loadCatalogReconciliationInputs({
    publicationRoot: "/publish",
    readFile,
    log: jest.fn(),
  });
  expect(validations).toHaveLength(3);
  expect(readFile).toHaveBeenCalledWith(
    path.join("/publish", "el10/x86_64/stable/validation.json"),
    "utf8",
  );
});

test("defers when a stable validation input cannot be read", async () => {
  const log = jest.fn();
  await expect(
    loadCatalogReconciliationInputs({
      publicationRoot: "/publish",
      readFile: async () => {
        throw new Error("missing");
      },
      log,
    }),
  ).resolves.toBeNull();
  expect(log).toHaveBeenCalledWith(
    "catalog reconciliation deferred",
    expect.stringContaining("validation.json"),
  );
});
