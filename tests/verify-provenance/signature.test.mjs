import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import verifyProvenanceSignature from "../../src/verify-provenance/signature.mjs";

const setup = (overrides = {}) => ({
  directory: "/provenance",
  stat: jest.fn(async () => ({ size: 1 })),
  run: jest.fn(async () => {}),
  environment: {},
  warn: jest.fn(),
  ...overrides,
});

test("verifies the detached signature", async () => {
  const input = setup();
  await verifyProvenanceSignature(input);
  const provenanceFile = path.join(input.directory, "provenance.json");
  expect(input.stat).toHaveBeenCalledWith(`${provenanceFile}.asc`);
  expect(input.run).toHaveBeenCalledWith("gpg", [
    "--batch",
    "--verify",
    `${provenanceFile}.asc`,
    provenanceFile,
  ]);
});

test("allows a missing signature only in unsigned development mode", async () => {
  const error = new Error("signature missing");
  const rejected = setup({
    stat: jest.fn(async () => {
      throw error;
    }),
  });
  await expect(verifyProvenanceSignature(rejected)).rejects.toThrow("signature missing");
  const allowed = setup({
    stat: jest.fn(async () => {
      throw error;
    }),
    environment: { ALLOW_UNSIGNED_PROVENANCE: "1", PROVENANCE_MODE: "development" },
  });
  await verifyProvenanceSignature(allowed);
  expect(allowed.warn).toHaveBeenCalledWith("Signature verification skipped: signature missing");
});

test("rejects a failed signature check outside unsigned development mode", async () => {
  const input = setup({
    run: jest.fn(async () => {
      throw new Error("bad signature");
    }),
  });
  await expect(verifyProvenanceSignature(input)).rejects.toThrow("bad signature");
});
