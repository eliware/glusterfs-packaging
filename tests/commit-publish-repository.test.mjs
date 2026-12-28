import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const readEnv = jest.fn((name, fallback) => settings[name] ?? fallback);
const list = jest.fn(async () => ["20261101T010000-old", "20261102T010000-new", "invalid"]);
const read = jest.fn(async () => JSON.stringify({ generation: "from-metadata" }));
const execute = jest.fn(async (_command, args) =>
  args[0] === "status" ? { stdout: "M package.deb\n" } : { stdout: "main\n" },
);
const resetExecute = () => {
  let pushed = false;
  execute.mockImplementation(async (_command, args) => {
    if (args[0] === "status") return { stdout: "M package.deb\n" };
    if (args[0] === "rev-list") return { stdout: pushed ? "0 0\n" : "1 0\n" };
    if (args[0] === "push") pushed = true;
    return { stdout: "main\n" };
  });
};
resetExecute();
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
  resetExecute();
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
  expect(execute).toHaveBeenCalledWith("git", ["push", "origin", "main:main"], {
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
  expect(log).toHaveBeenCalledWith("[repo-git] repository is clean. Remote history verified.");
});

test("uses module dependencies when callers omit all options", async () => {
  execute.mockResolvedValueOnce({ stdout: "" });
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await commitPublishRepository();
  expect(readEnv).toHaveBeenCalledWith(
    "GLUSTER_REPOSITORY_ROOT",
    "/var/eliware/glusterfs-repository",
  );
  expect(output).toHaveBeenCalledWith("[repo-git] repository is clean. Remote history verified.");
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
