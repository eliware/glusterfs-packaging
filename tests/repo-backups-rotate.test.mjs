import { beforeEach, test, expect, jest } from "@jest/globals";

const fs = {
  mkdir: jest.fn(async () => {}),
  rename: jest.fn(async () => {}),
  rm: jest.fn(async () => {}),
};
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: rotateRepositoryBackups } = await import("../src/repo-backups-rotate.mjs");

beforeEach(() => {
  fs.mkdir.mockReset().mockResolvedValue(undefined);
  fs.rename.mockReset().mockResolvedValue(undefined);
  fs.rm.mockReset().mockResolvedValue(undefined);
});

test("rotates retained repository backups and creates the first generation", async () => {
  await rotateRepositoryBackups();
  expect(fs.mkdir).toHaveBeenNthCalledWith(1, expect.stringMatching(/repo-backups$/), {
    recursive: true,
  });
  expect(fs.rm).toHaveBeenCalledWith(expect.stringMatching(/repo-backups[\\/]7$/), {
    recursive: true,
    force: true,
  });
  expect(fs.rename).toHaveBeenCalledTimes(6);
  expect(fs.rename).toHaveBeenNthCalledWith(
    1,
    expect.stringMatching(/repo-backups[\\/]6$/),
    expect.stringMatching(/repo-backups[\\/]7$/),
  );
  expect(fs.rename).toHaveBeenLastCalledWith(
    expect.stringMatching(/repo-backups[\\/]1$/),
    expect.stringMatching(/repo-backups[\\/]2$/),
  );
  expect(fs.mkdir).toHaveBeenNthCalledWith(2, expect.stringMatching(/repo-backups[\\/]1$/), {
    recursive: true,
  });
});

test("ignores missing generations and stops on other rename errors", async () => {
  fs.rename
    .mockRejectedValueOnce(Object.assign(new Error("missing"), { code: "ENOENT" }))
    .mockRejectedValueOnce(Object.assign(new Error("permission denied"), { code: "EACCES" }));
  await expect(rotateRepositoryBackups()).rejects.toMatchObject({ code: "EACCES" });
  expect(fs.rename).toHaveBeenCalledTimes(2);
  expect(fs.mkdir).toHaveBeenCalledTimes(1);
});
