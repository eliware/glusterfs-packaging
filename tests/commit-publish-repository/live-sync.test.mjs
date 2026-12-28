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
