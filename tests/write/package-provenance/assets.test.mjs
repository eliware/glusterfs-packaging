import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import stagePackageProvenanceAssets from "../../../src/write/package-provenance/assets.mjs";

test("stages generated and supplied assets and returns the staged names", async () => {
  const list = jest
    .fn()
    .mockResolvedValueOnce(["publication.log", "old.sig", "provided.bin"])
    .mockResolvedValueOnce(["old.sig", "provided.bin"]);
  const copy = jest.fn(async () => {});
  await expect(
    stagePackageProvenanceAssets({
      outputDir: "/output",
      stagedAssets: "/stage/assets",
      assets: [["signature", "/source/provided.bin"]],
      list,
      copy,
      pathAccess: jest.fn().mockRejectedValue(new Error("missing")),
    }),
  ).resolves.toEqual(["old.sig", "provided.bin"]);
  expect(copy).toHaveBeenNthCalledWith(
    1,
    path.join("/output", "assets", "old.sig"),
    path.join("/stage/assets", "old.sig"),
  );
  expect(copy).toHaveBeenNthCalledWith(
    2,
    "/source/provided.bin",
    path.join("/stage/assets", "provided.bin"),
  );
});

test("continues when generated assets are absent", async () => {
  const list = jest
    .fn()
    .mockRejectedValueOnce(new Error("missing directory"))
    .mockResolvedValueOnce([]);
  await expect(
    stagePackageProvenanceAssets({
      outputDir: "/output",
      stagedAssets: "/stage/assets",
      assets: [],
      list,
      copy: jest.fn(),
      pathAccess: jest.fn(),
    }),
  ).resolves.toEqual([]);
});

test.each([
  ["", "/file"],
  ["label", ""],
])("rejects invalid supplied assets", async (...asset) => {
  await expect(
    stagePackageProvenanceAssets({
      outputDir: "/output",
      stagedAssets: "/stage/assets",
      assets: [asset],
      list: jest.fn().mockResolvedValue([]),
      copy: jest.fn(),
      pathAccess: jest.fn(),
    }),
  ).rejects.toThrow("--asset requires LABEL FILE");
});

test("rejects a supplied asset that duplicates an existing staged name", async () => {
  await expect(
    stagePackageProvenanceAssets({
      outputDir: "/output",
      stagedAssets: "/stage/assets",
      assets: [["signature", "/source/file.sig"]],
      list: jest.fn().mockResolvedValue([]),
      copy: jest.fn(),
      pathAccess: jest.fn().mockResolvedValue(undefined),
    }),
  ).rejects.toThrow("duplicate provenance asset basename: file.sig");
});
