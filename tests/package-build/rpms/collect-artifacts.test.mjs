import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import collectRpmArtifacts from "../../../src/package-build/rpms/collect-artifacts.mjs";

test("copies RPM artifacts from each build directory and skips other files", async () => {
  const list = jest.fn(async (directory) =>
    directory === "/linux-rpm" ? ["glusterfs.rpm", "README"] : ["glusterfs-selinux.rpm"],
  );
  const copyFile = jest.fn(async () => {});
  await collectRpmArtifacts({
    directories: ["/linux-rpm", "/selinux"],
    outputDir: "/output",
    list,
    copyFile,
  });
  expect(copyFile).toHaveBeenNthCalledWith(
    1,
    path.join("/linux-rpm", "glusterfs.rpm"),
    path.join("/output", "glusterfs.rpm"),
  );
  expect(copyFile).toHaveBeenNthCalledWith(
    2,
    path.join("/selinux", "glusterfs-selinux.rpm"),
    path.join("/output", "glusterfs-selinux.rpm"),
  );
});

test("keeps empty artifact directories unchanged", async () => {
  const copyFile = jest.fn();
  await collectRpmArtifacts({
    directories: ["/empty"],
    outputDir: "/output",
    list: jest.fn(async () => []),
    copyFile,
  });
  expect(copyFile).not.toHaveBeenCalled();
});
