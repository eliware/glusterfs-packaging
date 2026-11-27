import { beforeEach, test, expect, jest } from "@jest/globals";

const missing = () => Object.assign(new Error("missing"), { code: "ENOENT" });
const fs = {
  lstat: jest.fn(async () => {
    throw missing();
  }),
  mkdir: jest.fn(async () => {}),
  rename: jest.fn(async () => {}),
  rm: jest.fn(async () => {}),
  symlink: jest.fn(async () => {}),
};
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: switchPublicationTarget } = await import("../../src/publication/switch.mjs");

beforeEach(() => {
  fs.lstat.mockReset().mockImplementation(async () => {
    throw missing();
  });
  fs.mkdir.mockReset().mockResolvedValue(undefined);
  fs.rename.mockReset().mockResolvedValue(undefined);
  fs.rm.mockReset().mockResolvedValue(undefined);
  fs.symlink.mockReset().mockResolvedValue(undefined);
});

test("installs a generation when the target does not exist", async () => {
  await switchPublicationTarget("/publish/stable", "/publish/generations/first", "one");
  expect(fs.mkdir).toHaveBeenCalledWith("/publish", { recursive: true });
  expect(fs.symlink).toHaveBeenCalledWith("generations/first", "/publish/stable.next", "dir");
  expect(fs.rename).toHaveBeenCalledWith("/publish/stable.next", "/publish/stable");
});

test("replaces an existing symbolic link atomically", async () => {
  fs.lstat.mockResolvedValueOnce({ isSymbolicLink: () => true });
  await switchPublicationTarget("/publish/stable", "/publish/generations/next", "two");
  expect(fs.rename).toHaveBeenCalledTimes(1);
  expect(fs.rename).toHaveBeenCalledWith("/publish/stable.next", "/publish/stable");
  expect(fs.rm).toHaveBeenCalledTimes(1);
});

test("moves a directory aside and removes it after installing the new target", async () => {
  fs.lstat.mockResolvedValueOnce({ isSymbolicLink: () => false });
  await switchPublicationTarget("/publish/stable", "/publish/generations/next", "two");
  expect(fs.rename).toHaveBeenNthCalledWith(1, "/publish/stable", "/publish/stable.previous-two");
  expect(fs.rename).toHaveBeenNthCalledWith(2, "/publish/stable.next", "/publish/stable");
  expect(fs.rm).toHaveBeenNthCalledWith(2, "/publish/stable.previous-two", {
    recursive: true,
    force: true,
  });
});

test("restores the previous directory when installing the next target fails", async () => {
  fs.lstat.mockResolvedValueOnce({ isSymbolicLink: () => false });
  const error = new Error("install failed");
  fs.rename.mockResolvedValueOnce(undefined).mockRejectedValueOnce(error).mockResolvedValueOnce();
  await expect(
    switchPublicationTarget("/publish/stable", "/publish/generations/next", "two"),
  ).rejects.toBe(error);
  expect(fs.rename).toHaveBeenNthCalledWith(3, "/publish/stable.previous-two", "/publish/stable");
});

test("preserves the install error when rollback also fails", async () => {
  fs.lstat.mockResolvedValueOnce({ isSymbolicLink: () => false });
  const error = new Error("install failed");
  fs.rename
    .mockResolvedValueOnce(undefined)
    .mockRejectedValueOnce(error)
    .mockRejectedValueOnce(new Error("rollback failed"));
  await expect(
    switchPublicationTarget("/publish/stable", "/publish/generations/next", "two"),
  ).rejects.toBe(error);
});

test("propagates non-missing inspection errors", async () => {
  const error = Object.assign(new Error("permission denied"), { code: "EACCES" });
  fs.lstat.mockRejectedValueOnce(error);
  await expect(
    switchPublicationTarget("/publish/stable", "/publish/generations/next", "two"),
  ).rejects.toBe(error);
});

test("installs a target when the previous directory disappears during the swap", async () => {
  fs.lstat.mockResolvedValueOnce({ isSymbolicLink: () => false });
  fs.rename.mockRejectedValueOnce(missing()).mockResolvedValueOnce(undefined);
  await switchPublicationTarget("/publish/stable", "/publish/generations/next", "two");
  expect(fs.rename).toHaveBeenLastCalledWith("/publish/stable.next", "/publish/stable");
});
