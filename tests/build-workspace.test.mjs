import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const mkdir = jest.fn(async () => {});
const readEnv = jest.fn((name, fallback) => settings[name] ?? fallback);
const has = jest.fn(async () => true);
const parse = jest.fn(async () => ({ GLUSTER_VERSION: "11.2", GLUSTER_TAG: "v11.2" }));
const removePath = jest.fn(async () => {});
const executeInteractive = jest.fn(async () => {});
const log = jest.fn();
jest.unstable_mockModule("node:fs/promises", () => ({ mkdir }));
jest.unstable_mockModule("../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    env: readEnv,
    exists: has,
    parseEnvFile: parse,
    repoRoot: "/repo",
    remove: removePath,
    runInteractive: executeInteractive,
  }))()["repoRoot"],
}));
jest.unstable_mockModule("../src/lib/env.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    parseEnvFile: parse,
    repoRoot: "/repo",
    remove: removePath,
    runInteractive: executeInteractive,
  }))()["env"],
}));
jest.unstable_mockModule("../src/lib/exists.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    parseEnvFile: parse,
    repoRoot: "/repo",
    remove: removePath,
    runInteractive: executeInteractive,
  }))()["exists"],
}));
jest.unstable_mockModule("../src/lib/remove.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    parseEnvFile: parse,
    repoRoot: "/repo",
    remove: removePath,
    runInteractive: executeInteractive,
  }))()["remove"],
}));
jest.unstable_mockModule("../src/lib/run-interactive.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    parseEnvFile: parse,
    repoRoot: "/repo",
    remove: removePath,
    runInteractive: executeInteractive,
  }))()["runInteractive"],
}));
jest.unstable_mockModule("../src/lib/parse-env-file.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    parseEnvFile: parse,
    repoRoot: "/repo",
    remove: removePath,
    runInteractive: executeInteractive,
  }))()["parseEnvFile"],
}));
const { default: buildWorkspace } = await import("../src/build-workspace.mjs");

afterEach(() => {
  for (const key of Object.keys(settings)) delete settings[key];
  for (const method of [mkdir, readEnv, has, parse, removePath, executeInteractive, log])
    method.mockClear();
  has.mockResolvedValue(true);
  parse.mockResolvedValue({ GLUSTER_VERSION: "11.2", GLUSTER_TAG: "v11.2" });
  executeInteractive.mockResolvedValue(undefined);
});

test("builds the configured workspace with default dependencies", async () => {
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await buildWorkspace();
  expect(parse).toHaveBeenCalledWith(path.join("/repo", "config/el10-x86_64.env"));
  expect(mkdir).toHaveBeenCalledWith(path.join("/workspaces", "ccache"), { recursive: true });
  expect(executeInteractive).toHaveBeenNthCalledWith(
    1,
    "node",
    [path.join("/repo", "bin/build-rpms.mjs")],
    expect.objectContaining({
      env: expect.objectContaining({ SOURCE_REF: "v11.2", APPLY_PATCHES: "1" }),
    }),
  );
  expect(executeInteractive).toHaveBeenNthCalledWith(
    2,
    "node",
    [
      path.join("/repo", "bin/make-repository.mjs"),
      path.join("/repo", "artifacts/el10/x86_64/11.2"),
      path.join("/repo", "artifacts/el10/x86_64/stable"),
    ],
    expect.any(Object),
  );
  expect(output).toHaveBeenCalledWith("Incremental workspace build completed: /workspaces/stable");
  output.mockRestore();
});

test("cleans configured output and runs a fast check only", async () => {
  settings.CLEAN_BUILD = "1";
  settings.FAST_CHECK_ONLY = "1";
  settings.WORKSPACE_ROOT = "/scratch/work";
  settings.SOURCE_DIR = "/scratch/source";
  settings.OUTPUT_DIR = "/scratch/output";
  settings.STABLE_DIR = "/scratch/stable";
  await buildWorkspace({ log });
  expect(removePath).toHaveBeenNthCalledWith(1, "/scratch/source");
  expect(removePath).toHaveBeenNthCalledWith(2, path.join("/scratch/work", "selinux-source"));
  expect(removePath).toHaveBeenNthCalledWith(3, "/scratch/output");
  expect(removePath).toHaveBeenNthCalledWith(4, "/scratch/stable");
  expect(executeInteractive).toHaveBeenCalledTimes(1);
  expect(executeInteractive.mock.calls[0][2].env.BUILD_ONLY).toBe("1");
});

test("rejects a missing build configuration", async () => {
  has.mockResolvedValue(false);
  await expect(buildWorkspace({ log })).rejects.toThrow(
    `build config does not exist: ${path.join("/repo", "config/el10-x86_64.env")}`,
  );
  expect(parse).not.toHaveBeenCalled();
});

test("rejects a missing packaging checkout", async () => {
  has.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  await expect(buildWorkspace({ log })).rejects.toThrow("packaging checkout does not exist: /repo");
});
