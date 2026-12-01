import { createHash } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import path, { normalize } from "node:path";
import collectProvenanceFiles from "../../../src/write/provenance/files.mjs";

const setup = (overrides = {}) => ({
  outputDir: "/output",
  assets: [],
  trees: [],
  treeRoots: [],
  createDir: jest.fn(async () => {}),
  copy: jest.fn(async () => {}),
  readFile: jest.fn(async (file) => Buffer.from(file)),
  readDir: jest.fn(async () => []),
  stat: jest.fn(async () => ({ isFile: () => true })),
  createHash,
  ...overrides,
});

test("collects a sorted hash for each copied asset", async () => {
  const input = setup({
    assets: [["signature", "/source/signature.asc"]],
  });
  const files = await collectProvenanceFiles(input);
  expect(files.map(({ path: filePath }) => filePath)).toEqual(["assets/signature.asc"]);
  expect(files[0]).toMatchObject({
    label: "signature",
    size: expect.any(Number),
    sha256: expect.any(String),
  });
  expect(input.copy).toHaveBeenCalledWith(
    "/source/signature.asc",
    path.join("/output", "assets", "signature.asc"),
  );
});

test("rejects invalid asset and tree options", async () => {
  await expect(collectProvenanceFiles(setup({ assets: [["", "/file"]] }))).rejects.toThrow(
    "--asset requires LABEL FILE",
  );
  await expect(collectProvenanceFiles(setup({ trees: [["tree", ""]] }))).rejects.toThrow(
    "--tree requires LABEL DIRECTORY",
  );
});

test("rejects non-file assets", async () => {
  await expect(
    collectProvenanceFiles(
      setup({
        assets: [["asset", "/asset"]],
        stat: async () => ({ isFile: () => false }),
      }),
    ),
  ).rejects.toThrow(`asset is not a file: ${normalize("/output/assets/asset")}`);
});
