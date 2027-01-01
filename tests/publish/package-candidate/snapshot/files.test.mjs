import { test, expect, jest } from "@jest/globals";
const readFile = jest.fn(async () => Buffer.from("rpm"));
const lstat = jest.fn(async (file) => ({
  isDirectory: () => file === "/candidate",
  size: 3,
  nlink: 1,
}));
jest.unstable_mockModule("node:fs/promises", () => ({
  readFile,
  lstat,
  readdir: async () => [
    { name: "a.rpm", isSymbolicLink: () => false, isDirectory: () => false, isFile: () => true },
  ],
}));
const { default: load } =
  await import("../../../../src/publish/package-candidate/snapshot/files.mjs");
test("indexes regular files", async () => {
  const files = await load("/candidate");
  expect(files.get("a.rpm").data).toEqual(Buffer.from("rpm"));
});
test("rejects invalid roots and hard links before reading bytes", async () => {
  readFile.mockClear();
  await expect(load("/file")).rejects.toThrow();
  lstat.mockResolvedValueOnce({ isDirectory: () => true }).mockResolvedValueOnce({ nlink: 2 });
  await expect(load("/candidate")).rejects.toThrow("hard link");
  expect(readFile).not.toHaveBeenCalled();
});
