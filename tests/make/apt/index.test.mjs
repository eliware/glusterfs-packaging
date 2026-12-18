import { expect, jest, test } from "@jest/globals";
import path from "node:path";

const fs = {
  copyFile: jest.fn(),
  mkdir: jest.fn(),
  readdir: jest.fn(),
  rm: jest.fn(),
  writeFile: jest.fn(),
};
const run = jest.fn(async (command) => ({
  stdout: command === "dpkg-scanpackages" ? "Package: gluster\n" : "",
}));
jest.unstable_mockModule("node:fs/promises", () => fs);
jest.unstable_mockModule("../../../src/lib/run.mjs", () => ({
  default: (() => ({ run }))()["run"],
}));
const { default: buildAptPackageIndex } = await import("../../../src/make/apt/index.mjs");

test("collects DEB packages and creates compressed package indexes", async () => {
  const copy = jest.fn();
  const createDirectory = jest.fn();
  const list = jest.fn(async () => ["gluster.deb", "README"]);
  const removePath = jest.fn();
  const write = jest.fn();
  const execute = jest.fn(async () => ({ stdout: "Package: gluster\n" }));
  const result = await buildAptPackageIndex({
    repository: "/apt",
    suite: "bookworm",
    architecture: "arm64",
    copy,
    createDirectory,
    list,
    removePath,
    execute,
    write,
  });
  const pool = path.join("/apt", "pool/main/g/glusterfs");
  expect(copy).toHaveBeenCalledWith(
    path.join("/apt", "gluster.deb"),
    path.join(pool, "gluster.deb"),
  );
  expect(removePath).toHaveBeenCalledWith(path.join("/apt", "gluster.deb"));
  expect(createDirectory).toHaveBeenCalledTimes(2);
  expect(result.packagesFile).toBe(
    path.join("/apt", "dists", "bookworm", "main", "binary-arm64", "Packages"),
  );
  expect(write).toHaveBeenCalledWith(result.packagesFile, "Package: gluster\n");
  expect(execute).toHaveBeenCalledTimes(3);
});

test("skips non-package files while writing an empty index", async () => {
  const execute = jest.fn(async () => ({ stdout: "" }));
  const copy = jest.fn();
  await buildAptPackageIndex({
    repository: "/apt",
    suite: "stable",
    architecture: "amd64",
    copy,
    createDirectory: jest.fn(),
    list: async () => ["README"],
    removePath: jest.fn(),
    execute,
    write: jest.fn(),
  });
  expect(copy).not.toHaveBeenCalled();
  expect(execute).toHaveBeenCalledTimes(3);
});

test("uses filesystem and command defaults", async () => {
  fs.readdir.mockResolvedValueOnce(["gluster.deb"]);
  fs.copyFile.mockClear();
  fs.mkdir.mockClear();
  fs.rm.mockClear();
  fs.writeFile.mockClear();
  run.mockClear();
  await buildAptPackageIndex({ repository: "/apt", suite: "stable", architecture: "amd64" });
  expect(fs.copyFile).toHaveBeenCalledTimes(1);
  expect(fs.mkdir).toHaveBeenCalledTimes(2);
  expect(fs.rm).toHaveBeenCalledTimes(1);
  expect(fs.writeFile).toHaveBeenCalledWith(
    path.join("/apt", "dists/stable/main/binary-amd64/Packages"),
    "Package: gluster\n",
  );
  expect(run).toHaveBeenCalledTimes(3);
});
