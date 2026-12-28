import { expect, jest, test } from "@jest/globals";
import installSmokePackages from "../../../../src/package/smoke/installed/installer.mjs";

test("selects and installs core RPM packages", async () => {
  const readdir = jest.fn(async () => [
    "glusterfs.x86_64.rpm",
    "glusterfs.src.rpm",
    "other.x86_64.rpm",
  ]);
  const run = jest.fn(async (_command, args) => ({
    stdout: args.at(-1).includes("other") ? "other.x86_64\n" : "glusterfs.x86_64\n",
  }));
  const runInteractive = jest.fn(async () => {});
  await expect(
    installSmokePackages({ format: "rpm", packageDir: "/packages", readdir, run, runInteractive }),
  ).resolves.toEqual(["/packages/glusterfs.x86_64.rpm"]);
  expect(runInteractive).toHaveBeenCalledTimes(2);
});

test("updates and installs DEB packages", async () => {
  const runInteractive = jest.fn(async () => {});
  await expect(
    installSmokePackages({
      format: "deb",
      packageDir: "/packages",
      readdir: async () => ["glusterfs.deb"],
      run: jest.fn(),
      runInteractive,
    }),
  ).resolves.toEqual(["/packages/glusterfs.deb"]);
  expect(runInteractive).toHaveBeenCalledTimes(3);
});

test("rejects empty package sets and RPM sets without core packages", async () => {
  await expect(
    installSmokePackages({
      format: "deb",
      packageDir: "/packages",
      readdir: async () => [],
      run: jest.fn(),
      runInteractive: jest.fn(),
    }),
  ).rejects.toThrow("no DEB packages");
  await expect(
    installSmokePackages({
      format: "rpm",
      packageDir: "/packages",
      readdir: async () => ["other.rpm"],
      run: async () => ({ stdout: "other.x86_64" }),
      runInteractive: jest.fn(),
    }),
  ).rejects.toThrow("no core RPM packages");
});
