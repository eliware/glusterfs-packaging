import { expect, jest, test } from "@jest/globals";
import compressAptPackageIndex from "../../../src/make/apt/compress-index.mjs";

test("compresses the package index with gzip and xz", async () => {
  const execute = jest.fn(async () => {});
  await compressAptPackageIndex({ packagesFile: "/repo/Packages", execute });
  expect(execute).toHaveBeenNthCalledWith(1, "sh", [
    "-c",
    'gzip -9 -c -- "$1" > "$2"',
    "gzip",
    "/repo/Packages",
    "/repo/Packages.gz",
  ]);
  expect(execute).toHaveBeenNthCalledWith(2, "sh", [
    "-c",
    'xz -9 -c -- "$1" > "$2"',
    "xz",
    "/repo/Packages",
    "/repo/Packages.xz",
  ]);
});
