import { expect, jest, test } from "@jest/globals";
import copyStableRepository from "../../src/sign/copy-stable-repository.mjs";

test("replaces the stable repository with the signed version", async () => {
  const removePath = jest.fn(async () => {});
  const createDirectory = jest.fn(async () => {});
  const copy = jest.fn(async () => {});
  await copyStableRepository({
    versionDir: "/version",
    stableDir: "/stable",
    removePath,
    createDirectory,
    copy,
  });
  expect(removePath).toHaveBeenCalledWith("/stable", { recursive: true, force: true });
  expect(createDirectory).toHaveBeenCalledWith("/stable", { recursive: true });
  expect(copy).toHaveBeenCalledWith("/version", "/stable", { recursive: true });
});
test("keeps an in-place signed repository intact", async () => {
  const write = jest.fn();
  await copyStableRepository({
    versionDir: "/stable/.",
    stableDir: "/stable",
    removePath: write,
    createDirectory: write,
    copy: write,
  });
  expect(write).not.toHaveBeenCalled();
});
