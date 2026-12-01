import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import adjustUbuntuPackages from "../../../src/package-build/patches/ubuntu.mjs";

test("updates Ubuntu dependencies and adds the compatibility override", async () => {
  const source = "/source";
  const control = path.join(source, "debian/control");
  const shlibs = path.join(source, "debian/shlibs.local");
  const write = jest.fn(async () => {});
  await adjustUbuntuPackages({
    sourceDir: source,
    has: async () => false,
    read: async () => "Depends: libaio1\n",
    write,
  });
  expect(write).toHaveBeenNthCalledWith(1, control, "Depends: libaio1t64\n");
  expect(write).toHaveBeenNthCalledWith(2, shlibs, "libaio 1 libaio1t64 (>= 0.3.93)\n");
});

test("keeps an existing Ubuntu compatibility override", async () => {
  const write = jest.fn(async () => {});
  await adjustUbuntuPackages({
    sourceDir: "/source",
    has: async () => true,
    read: async (file) =>
      file.endsWith("control") ? "Depends: libaio1t64\n" : "libaio 1 libaio1t64 (>= 0.3.93)\n",
    write,
  });
  expect(write).toHaveBeenCalledTimes(1);
});

test("adds a newline before an override in an existing shlibs file", async () => {
  const shlibs = path.join("/source", "debian/shlibs.local");
  const write = jest.fn(async () => {});
  await adjustUbuntuPackages({
    sourceDir: "/source",
    has: async () => true,
    read: async (file) => (file.endsWith("control") ? "Depends: libaio1\n" : "existing"),
    write,
  });
  expect(write).toHaveBeenCalledWith(shlibs, "existing\nlibaio 1 libaio1t64 (>= 0.3.93)\n");
});
