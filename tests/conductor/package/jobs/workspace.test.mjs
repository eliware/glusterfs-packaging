import { test, expect, jest } from "@jest/globals";
const readlink = jest.fn();
const rename = jest.fn();
jest.unstable_mockModule("node:fs/promises", () => ({
  readlink,
  rename,
  mkdir: jest.fn(),
  writeFile: jest.fn(),
  symlink: jest.fn(),
  lstat: async () => ({ isDirectory: () => true }),
  readFile: async (file) => (file.endsWith("builder") ? "" : "gen-0-1"),
  rm: jest.fn(),
}));
const { default: workspace } = await import("../../../../src/conductor/package/jobs/workspace.mjs");
const input = {
  lane: { id: "epel10-stable" },
  requestId: "2",
  attempt: 1,
  builderImage: "image",
  root: "/ram",
  run: jest.fn(async () => ({ stdout: "" })),
  check: jest.fn(),
};
test("rejects a cache pointer outside the lane", async () => {
  readlink.mockResolvedValue("../rolling");
  await expect(workspace(input)).rejects.toThrow();
  expect(input.run).not.toHaveBeenCalled();
});
test("keeps checkout but skips cache after an image change and stops before a failed promotion", async () => {
  readlink.mockResolvedValue("gen-1-1");
  const save = await workspace(input);
  expect(input.run).toHaveBeenCalledTimes(1);
  input.check.mockResolvedValueOnce().mockRejectedValueOnce(new Error("lease lost"));
  await expect(save()).rejects.toThrow("lease lost");
  expect(rename).not.toHaveBeenCalled();
});
test("promotes cold and warm workspaces and retains the previous generation", async () => {
  readlink.mockRejectedValueOnce(Object.assign(new Error(), { code: "ENOENT" }));
  await (
    await workspace(input)
  )();
  readlink.mockResolvedValue("gen-1-1");
  await (
    await workspace({ ...input, builderImage: "" })
  )();
  expect(rename).toHaveBeenCalledTimes(2);
  readlink.mockRejectedValueOnce(new Error("access"));
  await expect(workspace(input)).rejects.toThrow("access");
});
test("keeps the previous generation on the second build", async () => {
  readlink.mockResolvedValue("gen-0-1");
  await (
    await workspace(input)
  )();
  expect(rename).toHaveBeenCalledWith(
    "/lanes/epel10-stable/.gen-2-1",
    "/lanes/epel10-stable/current",
  );
});
