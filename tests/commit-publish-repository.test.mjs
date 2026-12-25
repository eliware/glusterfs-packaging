import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const readEnv = jest.fn((name, fallback) => settings[name] ?? fallback);
const list = jest.fn(async () => ["20261101T010000-old", "20261102T010000-new", "invalid"]);
const read = jest.fn(async () => JSON.stringify({ generation: "from-metadata" }));
const execute = jest.fn(async (_command, args) =>
  args[0] === "status" ? { stdout: "M package.deb\n" } : { stdout: "main\n" },
);
jest.unstable_mockModule("node:fs/promises", () => ({ readdir: list, readFile: read }));
jest.unstable_mockModule("../src/lib/env.mjs", () => ({
  default: (() => ({ env: readEnv, run: execute }))()["env"],
}));
jest.unstable_mockModule("../src/lib/run.mjs", () => ({
  default: (() => ({ env: readEnv, run: execute }))()["run"],
}));
const { default: commitPublishRepository } = await import("../src/commit-publish-repository.mjs");

afterEach(() => {
  for (const key of Object.keys(settings)) delete settings[key];
  for (const method of [readEnv, list, read, execute]) method.mockClear();
  list.mockResolvedValue(["20261101T010000-old", "20261102T010000-new", "invalid"]);
  read.mockResolvedValue(JSON.stringify({ generation: "from-metadata" }));
  execute.mockImplementation(async (_command, args) =>
    args[0] === "status" ? { stdout: "M package.deb\n" } : { stdout: "main\n" },
  );
});

test("commits and pushes the newest generation from the current branch", async () => {
  const log = jest.fn();
  await commitPublishRepository({ log, root: "/repository" });
  expect(execute).toHaveBeenNthCalledWith(1, "git", ["status", "--porcelain=v1"], {
    cwd: "/repository",
    capture: true,
  });
  expect(execute).toHaveBeenCalledWith(
    "git",
    [
      "-c",
      "user.name=Eliware",
      "-c",
      "user.email=github-actions[bot]@users.noreply.github.com",
      "commit",
      "-m",
      "Publish repository generation 20261102T010000-new",
    ],
    { cwd: "/repository", capture: false },
  );
  expect(execute).toHaveBeenLastCalledWith("git", ["push", "origin", "main:main"], {
    cwd: "/repository",
    capture: false,
  });
  expect(log).toHaveBeenCalledWith(
    "[repo-git] committed and pushed generation 20261102T010000-new",
  );
});

test("does not commit a clean repository", async () => {
  execute.mockResolvedValueOnce({ stdout: " \n" });
  const log = jest.fn();
  await commitPublishRepository({ log });
  expect(execute).toHaveBeenCalledWith("git", ["push", "origin", "main:main"], expect.any(Object));
  expect(log).toHaveBeenCalledWith("[repo-git] repository is clean. Push completed.");
});

test("uses module dependencies when callers omit all options", async () => {
  execute.mockResolvedValueOnce({ stdout: "" });
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await commitPublishRepository();
  expect(readEnv).toHaveBeenCalledWith(
    "GLUSTER_REPOSITORY_ROOT",
    "/var/eliware/glusterfs-repository",
  );
  expect(output).toHaveBeenCalledWith("[repo-git] repository is clean. Push completed.");
  output.mockRestore();
});

test("rejects detached HEAD when no branch is configured", async () => {
  execute.mockResolvedValueOnce({ stdout: "M file\n" }).mockResolvedValueOnce({ stdout: " " });
  await expect(commitPublishRepository({ log: jest.fn() })).rejects.toThrow(
    "repository HEAD is detached; set REPOSITORY_GIT_BRANCH",
  );
});

test("uses configured Git settings and the active metadata when generation listing fails", async () => {
  settings.REPOSITORY_GIT_BRANCH = "release";
  settings.REPOSITORY_GIT_REMOTE = "upstream";
  settings.REPOSITORY_GIT_USER_NAME = "Release Bot";
  settings.REPOSITORY_GIT_USER_EMAIL = "release@example.test";
  settings.GLUSTER_REPOSITORY_ROOT = "/custom/repository";
  list.mockRejectedValue(new Error("directory unavailable"));
  read.mockResolvedValue(JSON.stringify({ generation: "metadata-generation" }));
  await commitPublishRepository({ log: jest.fn() });
  expect(list).toHaveBeenCalledWith(path.join("/custom/repository", ".generations"));
  expect(read).toHaveBeenCalledWith(
    path.join("/custom/repository", "metadata", "active-generation.json"),
    "utf8",
  );
  expect(execute).toHaveBeenCalledWith(
    "git",
    ["push", "upstream", "release:release"],
    expect.any(Object),
  );
});

test("keeps an unknown generation when listing and metadata both fail", async () => {
  list.mockResolvedValue(["malformed"]);
  read.mockRejectedValue(new Error("metadata missing"));
  const log = jest.fn();
  await commitPublishRepository({ log });
  expect(log).toHaveBeenCalledWith("[repo-git] committed and pushed generation unknown");
});

test("keeps an unknown generation when metadata has no generation value", async () => {
  list.mockResolvedValue(["malformed"]);
  read.mockResolvedValue("{}");
  const log = jest.fn();
  await commitPublishRepository({ log });
  expect(log).toHaveBeenCalledWith("[repo-git] committed and pushed generation unknown");
});

test("pulls the pushed staging commit into a clean live repository", async () => {
  settings.GLUSTER_LIVE_REPOSITORY_ROOT = "/live";
  execute.mockImplementation(async (_command, args, options) => {
    if (args[0] === "status") return { stdout: options.cwd === "/live" ? "" : "M package.rpm\n" };
    if (args[0] === "symbolic-ref") return { stdout: "main\n" };
    if (args[0] === "rev-parse") return { stdout: "a".repeat(40) + "\n" };
    return { stdout: "" };
  });
  await commitPublishRepository({ log: jest.fn(), root: "/staging" });
  expect(execute).toHaveBeenCalledWith("git", ["pull", "--ff-only", "origin", "main"], {
    cwd: "/live",
    capture: true,
  });
  expect(execute).toHaveBeenCalledWith("git", ["rev-parse", "HEAD"], {
    cwd: "/live",
    capture: true,
  });
});

test("does not pull when the live repository has local changes", async () => {
  settings.GLUSTER_LIVE_REPOSITORY_ROOT = "/live";
  execute.mockImplementation(async (_command, args, options) => {
    if (args[0] === "status")
      return { stdout: options.cwd === "/live" ? "M local-file\n" : "M package.rpm\n" };
    if (args[0] === "symbolic-ref") return { stdout: "main\n" };
    if (args[0] === "rev-parse") return { stdout: "a".repeat(40) + "\n" };
    return { stdout: "" };
  });
  await expect(commitPublishRepository({ log: jest.fn(), root: "/staging" })).rejects.toThrow(
    "live repository has local changes",
  );
  expect(execute).not.toHaveBeenCalledWith(
    "git",
    ["pull", "--ff-only", "origin", "main"],
    expect.any(Object),
  );
});

test("rejects when the live checkout does not reach the pushed staging commit", async () => {
  settings.GLUSTER_LIVE_REPOSITORY_ROOT = "/live";
  execute.mockImplementation(async (_command, args, options) => {
    if (args[0] === "status") return { stdout: options.cwd === "/live" ? "" : "M package.rpm\n" };
    if (args[0] === "symbolic-ref") return { stdout: "main\n" };
    if (args[0] === "rev-parse")
      return { stdout: options.cwd === "/live" ? "b".repeat(40) : "a".repeat(40) };
    return { stdout: "" };
  });
  await expect(commitPublishRepository({ log: jest.fn(), root: "/staging" })).rejects.toThrow(
    "does not match staging commit",
  );
});

test("rejects an empty staging commit identity", async () => {
  settings.GLUSTER_LIVE_REPOSITORY_ROOT = "/live";
  execute.mockImplementation(async (_command, args, options) => {
    if (args[0] === "status") return { stdout: options.cwd === "/live" ? "" : "M package.rpm\n" };
    if (args[0] === "symbolic-ref") return { stdout: "main\n" };
    if (args[0] === "rev-parse") return { stdout: "" };
    return { stdout: "" };
  });
  await expect(commitPublishRepository({ log: jest.fn(), root: "/staging" })).rejects.toThrow(
    "does not match staging commit",
  );
});
