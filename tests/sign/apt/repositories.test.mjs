import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const root = path.join("/", "repository");
const readEnv = jest.fn((name, fallback = "") => settings[name] ?? fallback);
const has = jest.fn(async () => true);
const list = jest.fn(async (directory) => {
  if (directory === root) return ["debian"];
  if (directory === path.join(root, "debian")) return ["stable"];
  if (directory === path.join(root, "debian", "stable")) return ["amd64"];
  return [];
});
const execute = jest.fn(async () => {});
jest.unstable_mockModule("node:fs/promises", () => ({ readdir: list }));
jest.unstable_mockModule("../../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    run: execute,
  }))()["env"],
}));
jest.unstable_mockModule("../../../src/lib/exists.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    run: execute,
  }))()["exists"],
}));
jest.unstable_mockModule("../../../src/lib/run.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    run: execute,
  }))()["run"],
}));
const { default: signRepositories } = await import("../../../src/sign/apt/repositories.mjs");

const reset = () => {
  for (const key of Object.keys(settings)) delete settings[key];
  settings.APT_SIGNING_KEY = "release-key";
  readEnv.mockClear();
  has.mockClear();
  list.mockClear();
  execute.mockClear();
  has.mockResolvedValue(true);
  list.mockImplementation(async (directory) => {
    if (directory === root) return ["debian"];
    if (directory === path.join(root, "debian")) return ["stable"];
    if (directory === path.join(root, "debian", "stable")) return ["amd64"];
    return [];
  });
  execute.mockResolvedValue(undefined);
};
reset();
afterEach(reset);

test("signs each release file with a configured key and passphrase", async () => {
  settings.APT_SIGNING_PASSPHRASE_FILE = "/secrets/passphrase";
  const environment = { GPG_TTY: "/dev/tty", RELEASE_VERSION: "12.0" };
  const log = jest.fn();
  await signRepositories(root, { environment, log });
  const versionRoot = path.join(root, "debian", "stable", "amd64", "12.0");
  const base = [
    "--batch",
    "--yes",
    "--no-tty",
    "--pinentry-mode",
    "loopback",
    "--passphrase-file",
    "/secrets/passphrase",
    "--local-user",
    "release-key",
  ];
  expect(execute).toHaveBeenNthCalledWith(
    1,
    "gpg",
    [
      ...base.slice(0, 7),
      "--clearsign",
      ...base.slice(7),
      "--output",
      path.join(versionRoot, "dists/stable/InRelease"),
      path.join(versionRoot, "dists/stable/Release"),
    ],
    { env: { RELEASE_VERSION: "12.0" } },
  );
  expect(execute).toHaveBeenCalledTimes(2);
  expect(environment.GPG_TTY).toBe("/dev/tty");
  expect(log).toHaveBeenCalledWith("Signed Debian-family repository metadata");
});

test("uses the RPM signing key and default passphrase flags", async () => {
  delete settings.APT_SIGNING_KEY;
  settings.RPM_SIGNING_KEY = "fallback-key";
  has.mockResolvedValue(true);
  await signRepositories(root, { environment: {}, log: jest.fn() });
  expect(execute).toHaveBeenCalledTimes(2);
  expect(execute.mock.calls[0][1]).toContain("fallback-key");
  expect(execute.mock.calls[0][1]).not.toContain("--passphrase-file");
  expect(has).toHaveBeenCalledWith(
    path.join(root, "debian", "stable", "amd64", "11.2", "dists/stable/Release"),
  );
});

test("skips suites without a Release file", async () => {
  has.mockResolvedValue(false);
  await signRepositories(root, { log: jest.fn(), environment: {} });
  expect(execute).not.toHaveBeenCalled();
});

test("requires the repository root and a signing key", async () => {
  await expect(signRepositories("", { log: jest.fn() })).rejects.toThrow("DEB_ROOT is required");
  delete settings.APT_SIGNING_KEY;
  await expect(signRepositories(root, { log: jest.fn() })).rejects.toThrow(
    "APT_SIGNING_KEY or RPM_SIGNING_KEY is required",
  );
});

test("uses default environment and dependencies when callers omit them", async () => {
  settings.DEB_ROOT = root;
  const argument = process.argv[2];
  process.argv[2] = undefined;
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  try {
    await signRepositories();
  } finally {
    process.argv[2] = argument;
    output.mockRestore();
  }
  expect(readEnv).toHaveBeenCalledWith("DEB_ROOT", "");
  expect(list).toHaveBeenCalledWith(root);
});
