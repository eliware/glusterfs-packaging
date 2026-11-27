import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const readEnv = jest.fn((name, fallback = "") => settings[name] ?? fallback);
const copy = jest.fn(async () => {});
const createDirectory = jest.fn(async () => {});
const list = jest.fn(async () => ["gluster.deb", "symbols.deb", "README"]);
const removePath = jest.fn(async () => {});
const write = jest.fn(async () => {});
const execute = jest.fn(async (command) => ({
  stdout: command === "dpkg-scanpackages" ? "Package: gluster\n" : "Release data\n",
}));
jest.unstable_mockModule("node:fs/promises", () => ({
  copyFile: copy,
  mkdir: createDirectory,
  readdir: list,
  rm: removePath,
  writeFile: write,
}));
jest.unstable_mockModule("../../src/lib.mjs", () => ({ env: readEnv, run: execute }));
const { default: makeAptRepository } = await import("../../src/make/apt-repository.mjs");

const reset = () => {
  for (const key of Object.keys(settings)) delete settings[key];
  for (const method of [readEnv, copy, createDirectory, list, removePath, write, execute])
    method.mockClear();
  list.mockResolvedValue(["gluster.deb", "symbols.deb", "README"]);
  execute.mockImplementation(async (command) => ({
    stdout: command === "dpkg-scanpackages" ? "Package: gluster\n" : "Release data\n",
  }));
};
reset();
afterEach(reset);

test("builds and signs the Debian repository using its configured passphrase", async () => {
  settings.APT_SIGNING_KEY = "apt-key";
  settings.APT_SIGNING_PASSPHRASE_FILE = "/secret/passphrase";
  const repository = path.join("/", "apt-repo");
  const environment = { GPG_TTY: "terminal", KEEP: "value" };
  const log = jest.fn();
  await makeAptRepository(repository, "bookworm", "arm64", { environment, log });
  const pool = path.join(repository, "pool/main/g/glusterfs");
  const binary = path.join(repository, "dists", "bookworm", "main", "binary-arm64");
  expect(copy).toHaveBeenCalledTimes(2);
  expect(removePath).toHaveBeenCalledTimes(2);
  expect(createDirectory).toHaveBeenNthCalledWith(1, pool, { recursive: true });
  expect(write).toHaveBeenCalledWith(path.join(binary, "Packages"), "Package: gluster\n");
  expect(write).toHaveBeenCalledWith(
    path.join(repository, "dists", "bookworm", "Release"),
    "Release data\n",
  );
  expect(execute).toHaveBeenCalledTimes(6);
  expect(execute.mock.calls[4][1]).toContain("/secret/passphrase");
  expect(execute.mock.calls[4][2]).toEqual({ env: { KEEP: "value" } });
  expect(environment.GPG_TTY).toBe("terminal");
  expect(log).toHaveBeenCalledWith(`APT repository generated: ${repository}`);
});

test("uses the fallback signing key and omits passphrase arguments", async () => {
  settings.RPM_SIGNING_KEY = "rpm-key";
  list.mockResolvedValue([]);
  await makeAptRepository("/repo", "stable", "amd64", { environment: {}, log: jest.fn() });
  expect(copy).not.toHaveBeenCalled();
  expect(removePath).not.toHaveBeenCalled();
  expect(execute.mock.calls[4][1]).toContain("rpm-key");
  expect(execute.mock.calls[4][1]).not.toContain("--passphrase-file");
});

test("generates an unsigned repository when no signing key is configured", async () => {
  await makeAptRepository("/repo", "stable", "amd64", { log: jest.fn(), environment: {} });
  expect(execute).toHaveBeenCalledTimes(4);
});

test("requires a repository root", async () => {
  await expect(makeAptRepository("", "stable", "amd64", { log: jest.fn() })).rejects.toThrow(
    "APT repository root is required",
  );
});

test("uses default repository settings and module dependencies", async () => {
  settings.APT_REPO_ROOT = path.join("/", "default-repository");
  const args = [process.argv[2], process.argv[3], process.argv[4]];
  process.argv[2] = undefined;
  process.argv[3] = undefined;
  process.argv[4] = undefined;
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  try {
    await makeAptRepository();
  } finally {
    [process.argv[2], process.argv[3], process.argv[4]] = args;
    output.mockRestore();
  }
  expect(readEnv).toHaveBeenCalledWith("APT_REPO_ROOT", "");
  expect(createDirectory).toHaveBeenCalledWith(
    path.join(path.resolve(settings.APT_REPO_ROOT), "pool/main/g/glusterfs"),
    { recursive: true },
  );
});
