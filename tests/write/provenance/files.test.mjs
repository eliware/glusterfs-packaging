import { createHash } from "node:crypto";
import { expect, jest, test } from "@jest/globals";
import path, { normalize } from "node:path";
import collectProvenanceFiles from "../../../src/write/provenance/files.mjs";

const fileEntry = (name) => ({ name, isDirectory: () => false, isFile: () => true });
const directoryEntry = (name) => ({ name, isDirectory: () => true, isFile: () => false });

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

test("collects sorted hashes for assets, named trees, and tree roots", async () => {
  const readDir = jest.fn(async (directory) => {
    if (directory === "/tree") return [fileEntry("z.txt"), directoryEntry("nested")];
    if (directory === path.join("/tree", "nested")) return [fileEntry("a.txt")];
    if (directory === "/root") return [fileEntry("root.txt")];
    return [];
  });
  const input = setup({
    assets: [["signature", "/source/signature.asc"]],
    trees: [["payload", "/tree"]],
    treeRoots: ["/root"],
    readDir,
  });
  const files = await collectProvenanceFiles(input);
  expect(files.map(({ path: filePath }) => filePath)).toEqual([
    "assets/signature.asc",
    "payload/nested/a.txt",
    "payload/z.txt",
    "root.txt",
  ]);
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

test("rejects unsupported entries and non-file assets", async () => {
  const unsupported = { name: "socket", isDirectory: () => false, isFile: () => false };
  await expect(
    collectProvenanceFiles(
      setup({ trees: [["tree", "/tree"]], readDir: async () => [unsupported] }),
    ),
  ).rejects.toThrow("provenance tree contains unsupported entry");
  await expect(
    collectProvenanceFiles(
      setup({
        assets: [["asset", "/asset"]],
        stat: async () => ({ isFile: () => false }),
      }),
    ),
  ).rejects.toThrow(`asset is not a file: ${normalize("/output/assets/asset")}`);
});
