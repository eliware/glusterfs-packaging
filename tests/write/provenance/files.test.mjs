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

test("copies an asset into the provenance output tree", async () => {
  const input = setup({
    assets: [["signature", "/source/signature.asc"]],
  });
  const files = await collectProvenanceFiles(input);
  expect(files.map(({ path: filePath }) => filePath)).toEqual(["assets/signature.asc"]);
  expect(files[0]).toMatchObject({ label: "signature", path: "assets/signature.asc" });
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

test("collects labeled trees and tree-root files in sorted order", async () => {
  const readDir = async (directory) => {
    if (directory === "/tree")
      return [
        { name: "nested", isDirectory: () => true, isFile: () => false },
        { name: "top.txt", isDirectory: () => false, isFile: () => true },
      ];
    if (directory === path.join("/tree", "nested"))
      return [{ name: "item.txt", isDirectory: () => false, isFile: () => true }];
    return [{ name: "root.txt", isDirectory: () => false, isFile: () => true }];
  };
  const files = await collectProvenanceFiles(
    setup({ trees: [["source", "/tree"]], treeRoots: ["/root"], readDir }),
  );
  expect(files.map((file) => file.path)).toEqual([
    "root.txt",
    "source/nested/item.txt",
    "source/top.txt",
  ]);
});
