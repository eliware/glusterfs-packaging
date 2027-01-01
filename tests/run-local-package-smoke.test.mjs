import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const readEnv = jest.fn((name, fallback = "") => settings[name] ?? fallback);
const has = jest.fn(async () => true);
const execute = jest.fn(async () => {});
jest.unstable_mockModule("../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    env: readEnv,
    exists: has,
    repoRoot: "/repo",
    run: execute,
  }))()["repoRoot"],
}));
jest.unstable_mockModule("../src/lib/env.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    repoRoot: "/repo",
    run: execute,
  }))()["env"],
}));
jest.unstable_mockModule("../src/lib/exists.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    repoRoot: "/repo",
    run: execute,
  }))()["exists"],
}));
jest.unstable_mockModule("../src/lib/run.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    repoRoot: "/repo",
    run: execute,
  }))()["run"],
}));
const { default: runSmoke } = await import("../src/run-local-package-smoke.mjs");

afterEach(() => {
  for (const key of Object.keys(settings)) delete settings[key];
  for (const method of [readEnv, has, execute]) method.mockClear();
  has.mockResolvedValue(true);
  execute.mockResolvedValue(undefined);
});

const setRequiredSettings = (format = "rpm") => {
  settings.PACKAGE_FORMAT = format;
  settings.REPO_DIR = "/packages";
  settings.SMOKE_OS = "centos-stream-10";
  settings.SMOKE_RESULT = "/results/smoke.json";
};

test("runs the RPM package smoke test with default runtime settings", async () => {
  setRequiredSettings();
  const log = jest.spyOn(console, "log").mockImplementation(() => {});
  await runSmoke();
  expect(execute).toHaveBeenCalledWith("node", [path.join("/repo", "bin/smoke-install.mjs")], {
    stream: true,
    env: expect.objectContaining({
      PACKAGE_FORMAT: "rpm",
      REPO_DIR: "/packages",
      SMOKE_OS: "centos-stream-10",
      SMOKE_RESULT: "/results/smoke.json",
      CONTAINER_RUNTIME: "docker",
      CONDUCTOR_RUN_ID: "",
    }),
  });
  expect(log).toHaveBeenNthCalledWith(1, "[local-smoke-2] rpm centos-stream-10 starting");
  expect(log).toHaveBeenNthCalledWith(2, "[local-smoke-2] rpm centos-stream-10 passed");
  log.mockRestore();
});

test("rejects a missing package directory", async () => {
  setRequiredSettings();
  has.mockResolvedValue(false);
  await expect(runSmoke({ log: jest.fn() })).rejects.toThrow(
    "package directory does not exist: /packages",
  );
});

test("rejects unsupported package formats", async () => {
  setRequiredSettings("source");
  await expect(runSmoke({ log: jest.fn() })).rejects.toThrow("unsupported package format: source");
});
test("requires a repository and result path", async () => {
  await expect(runSmoke({ readEnv: () => "" })).rejects.toThrow("REPO_DIR");
});
