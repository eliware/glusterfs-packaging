import { jest, test, expect } from "@jest/globals";

jest.spyOn(console, "log").mockImplementation(() => {});

const values = {};
const operations = [];
const fs = {
  copyFile: jest.fn(async (...args) => operations.push(["copyFile", ...args])),
  mkdir: jest.fn(async () => {}),
  readFile: jest.fn(async () => ""),
  writeFile: jest.fn(async () => {}),
  readdir: jest.fn(async (directory) => {
    directory = String(directory).replaceAll("\\", "/");
    if (directory.endsWith("artifacts/el10/x86_64/stable")) return ["old.rpm", "README"];
    if (directory.endsWith("extras/LinuxRPM")) return ["new.rpm", "README"];
    if (directory.endsWith("selinux-source")) return ["selinux.rpm", "glusterfs-selinux.spec"];
    return [];
  }),
  rm: jest.fn(async () => {}),
};
const env = (name, fallback) => values[name] ?? fallback;
const exists = jest.fn(async (file) => {
  if (values.MISSING_CONFIG && String(file).endsWith("el10-x86_64.env")) return false;
  if (String(file).endsWith("glusterfs-selinux.spec")) return Boolean(values.SELINUX_EXISTS);
  return true;
});
const run = jest.fn(async () => ({ stdout: "8" }));
const runInteractive = jest.fn(async (...args) => operations.push(["run", ...args]));
const parseEnvFile = jest.fn(async () => ({
  GLUSTER_TAG: "v11.2",
  SELINUX_TAG: "main",
  SELINUX_REPOSITORY: "https://example.test/selinux",
}));
jest.unstable_mockModule("node:fs/promises", () => fs);
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    commandExists: jest.fn(async () => true),
    env,
    exists,
    parseEnvFile,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["repoRoot"],
}));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    commandExists: jest.fn(async () => true),
    env,
    exists,
    parseEnvFile,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/exists.mjs", () => ({
  default: (() => ({
    commandExists: jest.fn(async () => true),
    env,
    exists,
    parseEnvFile,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["exists"],
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({
  default: (() => ({
    commandExists: jest.fn(async () => true),
    env,
    exists,
    parseEnvFile,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["run"],
}));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({
    commandExists: jest.fn(async () => true),
    env,
    exists,
    parseEnvFile,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["runInteractive"],
}));
jest.unstable_mockModule("../../src/lib/command-exists.mjs", () => ({
  default: (() => ({
    commandExists: jest.fn(async () => true),
    env,
    exists,
    parseEnvFile,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["commandExists"],
}));
jest.unstable_mockModule("../../src/lib/parse-env-file.mjs", () => ({
  default: (() => ({
    commandExists: jest.fn(async () => true),
    env,
    exists,
    parseEnvFile,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["parseEnvFile"],
}));
jest.unstable_mockModule("../../src/python-patch.mjs", () => ({ default: () => "skip" }));
jest.unstable_mockModule("../../src/package-build/rpms/prepare-source.mjs", () => ({
  default: jest.fn(async () => {}),
}));
jest.unstable_mockModule("../../src/package-build/rpms/configure-source.mjs", () => ({
  default: jest.fn(async () => ({ buildEnv: {} })),
}));
const { default: buildRpms } = await import("../../src/package-build/rpms.mjs");

test("RPM build coordinator handles config errors and build-only mode", async () => {
  values.MISSING_CONFIG = true;
  await expect(buildRpms()).rejects.toThrow("build config does not exist");
  values.MISSING_CONFIG = false;
  values.BUILD_ONLY = "1";
  await buildRpms();
  expect(runInteractive).toHaveBeenCalledWith("make", ["-j", "8"], expect.any(Object));
});

test("RPM build coordinator builds and copies RPM outputs", async () => {
  values.BUILD_ONLY = "0";
  values.SELINUX_EXISTS = false;
  await buildRpms();
  expect(
    operations.some(([kind, ...args]) => kind === "copyFile" && args[0].endsWith("new.rpm")),
  ).toBe(true);
  expect(runInteractive).toHaveBeenCalledWith("make", ["prep"], expect.any(Object));
  values.SELINUX_EXISTS = true;
  await buildRpms();
  expect(runInteractive).not.toHaveBeenLastCalledWith("git", expect.anything());
});
