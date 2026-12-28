import { expect, jest, test } from "@jest/globals";
import synchronizeLiveRepository from "../../src/commit-publish-repository/live-sync.mjs";

test("checks and synchronizes the live checkout", async () => {
  const execute = jest.fn(async (_command, args, options) => ({
    stdout: options.cwd === "/staging" ? "abc123\n" : args[0] === "status" ? "" : "abc123\n",
  }));
  const log = jest.fn();
  await synchronizeLiveRepository({
    liveRoot: "/live",
    root: "/staging",
    remote: "origin",
    branch: "main",
    execute,
    log,
  });
  expect(execute).toHaveBeenCalledWith("git", ["pull", "--ff-only", "origin", "main"], {
    cwd: "/live",
    capture: true,
  });
  expect(log).toHaveBeenCalledWith("[repo-git] live repository synchronized to abc123");
});

test("skips an unconfigured live checkout", async () => {
  const execute = jest.fn();
  await synchronizeLiveRepository({ liveRoot: "", execute, log: jest.fn() });
  expect(execute).not.toHaveBeenCalled();
});

test("rejects a dirty live checkout before pulling", async () => {
  const execute = jest.fn(async (_command, args, options) => ({
    stdout: args[0] === "status" && options.cwd === "/live" ? "M local-file\n" : "abc123\n",
  }));
  await expect(
    synchronizeLiveRepository({
      liveRoot: "/live",
      root: "/staging",
      remote: "origin",
      branch: "main",
      execute,
      log: jest.fn(),
    }),
  ).rejects.toThrow("live repository has local changes");
  expect(execute).not.toHaveBeenCalledWith(
    "git",
    ["pull", "--ff-only", "origin", "main"],
    expect.any(Object),
  );
});

test("rejects a live checkout that does not match staging", async () => {
  const execute = jest.fn(async (_command, args, options) => ({
    stdout: options.cwd === "/staging" ? "abc123\n" : args[0] === "status" ? "" : "def456\n",
  }));
  await expect(
    synchronizeLiveRepository({
      liveRoot: "/live",
      root: "/staging",
      remote: "origin",
      branch: "main",
      execute,
      log: jest.fn(),
    }),
  ).rejects.toThrow("does not match staging commit");
});

test("rejects an empty staging revision", async () => {
  const execute = jest.fn(async (_command, args, options) => ({
    stdout: options.cwd === "/staging" ? "" : args[0] === "status" ? "" : "def456\n",
  }));
  await expect(
    synchronizeLiveRepository({
      liveRoot: "/live",
      root: "/staging",
      remote: "origin",
      branch: "main",
      execute,
      log: jest.fn(),
    }),
  ).rejects.toThrow("does not match staging commit");
});
