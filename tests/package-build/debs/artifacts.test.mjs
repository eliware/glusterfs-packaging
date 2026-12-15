import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import collectDebArtifacts from "../../../src/package-build/debs/artifacts.mjs";

test("copies DEBs and returns the packages in the output directory", async () => {
  const sourceDir = path.join("workspace", "source");
  const outputDir = path.join("output");
  const list = jest.fn(async (directory) =>
    directory === outputDir ? ["gluster.deb", "existing.deb", "notes"] : ["gluster.deb", "notes"],
  );
  const copy = jest.fn(async () => {});
  await expect(collectDebArtifacts({ sourceDir, outputDir, list, copy })).resolves.toEqual([
    "gluster.deb",
    "existing.deb",
  ]);
  expect(copy).toHaveBeenCalledTimes(1);
  expect(copy).toHaveBeenCalledWith(
    path.join("workspace", "gluster.deb"),
    path.join(outputDir, "gluster.deb"),
  );
  expect(list).toHaveBeenNthCalledWith(1, path.dirname(sourceDir));
  expect(list).toHaveBeenNthCalledWith(2, outputDir);
});

test("rejects an output directory without DEBs", async () => {
  const copy = jest.fn(async () => {});
  await expect(
    collectDebArtifacts({
      sourceDir: path.join("workspace", "source"),
      outputDir: "output",
      list: jest.fn(async () => ["notes"]),
      copy,
    }),
  ).rejects.toThrow("no DEBs were produced in output");
  expect(copy).not.toHaveBeenCalled();
});
