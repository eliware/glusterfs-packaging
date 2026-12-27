import { test, expect, jest } from "@jest/globals";
import path from "node:path";

const fs = {
  copyFile: jest.fn(async () => {}),
  mkdir: jest.fn(async () => {}),
  readdir: jest.fn(async () => ["README"]),
  rm: jest.fn(async () => {}),
};
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: stageAptPackagePool } = await import("../../../src/make/apt/package-pool.mjs");

test("moves DEB files into the package pool and leaves other files", async () => {
  const copy = jest.fn(async () => {});
  const removePath = jest.fn(async () => {});
  const createDirectory = jest.fn(async () => {});
  const pool = await stageAptPackagePool({
    repository: "/apt",
    copy,
    removePath,
    createDirectory,
    list: async () => ["gluster.deb", "README"],
  });
  expect(pool).toBe(path.join("/apt", "pool/main/g/glusterfs"));
  expect(createDirectory).toHaveBeenCalledWith(pool, { recursive: true });
  expect(copy).toHaveBeenCalledWith(
    path.join("/apt", "gluster.deb"),
    path.join(pool, "gluster.deb"),
  );
  expect(removePath).toHaveBeenCalledWith(path.join("/apt", "gluster.deb"));
  expect(copy).toHaveBeenCalledTimes(1);
  expect(removePath).toHaveBeenCalledTimes(1);
});

test("creates an empty package pool when no DEB files exist", async () => {
  const copy = jest.fn();
  await stageAptPackagePool({
    repository: "/apt",
    copy,
    createDirectory: jest.fn(),
    list: async () => ["README"],
    removePath: jest.fn(),
  });
  expect(copy).not.toHaveBeenCalled();
});

test("uses the default filesystem functions", async () => {
  fs.copyFile.mockClear();
  fs.mkdir.mockClear();
  fs.readdir.mockResolvedValueOnce(["README"]);
  fs.rm.mockClear();
  await stageAptPackagePool({ repository: "/apt" });
  expect(fs.mkdir).toHaveBeenCalledWith(path.join("/apt", "pool/main/g/glusterfs"), {
    recursive: true,
  });
  expect(fs.copyFile).not.toHaveBeenCalled();
  expect(fs.rm).not.toHaveBeenCalled();
});
