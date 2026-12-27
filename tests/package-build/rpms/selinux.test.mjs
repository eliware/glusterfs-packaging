import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import buildSelinuxRpms from "../../../src/package-build/rpms/selinux.mjs";

function createOptions(present) {
  return {
    config: { SELINUX_TAG: "main", SELINUX_REPOSITORY: "https://example.test/selinux" },
    selinuxDir: "selinux",
    exists: jest.fn(async () => present),
    list: jest.fn(async () => ["stale.rpm", "glusterfs-selinux.spec"]),
    remove: jest.fn(async () => {}),
    runInteractive: jest.fn(async () => {}),
  };
}

test("clones the SELinux source before building its packages", async () => {
  const options = createOptions(false);
  await buildSelinuxRpms(options);
  expect(options.exists).toHaveBeenCalledWith(path.join("selinux", "glusterfs-selinux.spec"));
  expect(options.runInteractive.mock.calls).toEqual([
    [
      "git",
      ["clone", "--branch", "main", "--depth", "1", "https://example.test/selinux", "selinux"],
    ],
    ["make", ["prep"], { cwd: "selinux" }],
    ["make", ["rpms"], { cwd: "selinux" }],
    ["make", ["srcrpm"], { cwd: "selinux" }],
  ]);
  expect(options.remove).toHaveBeenCalledWith(path.join("selinux", "stale.rpm"), {
    force: true,
  });
});

test("uses the existing SELinux source", async () => {
  const options = createOptions(true);
  await buildSelinuxRpms(options);
  expect(options.runInteractive.mock.calls).toEqual([
    ["make", ["prep"], { cwd: "selinux" }],
    ["make", ["rpms"], { cwd: "selinux" }],
    ["make", ["srcrpm"], { cwd: "selinux" }],
  ]);
  expect(options.remove).toHaveBeenCalledWith(path.join("selinux", "stale.rpm"), {
    force: true,
  });
});

test("stops the build when source preparation fails", async () => {
  const options = createOptions(false);
  options.runInteractive.mockRejectedValueOnce(new Error("clone failed"));
  await expect(buildSelinuxRpms(options)).rejects.toThrow("clone failed");
  expect(options.runInteractive).toHaveBeenCalledTimes(1);
});
