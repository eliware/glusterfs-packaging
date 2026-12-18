import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const readEnv = jest.fn((name, fallback = "") => settings[name] ?? fallback);
const list = jest.fn(async () => [
  "glusterfs-11.2.x86_64.rpm",
  "glusterfs-selinux-11.2.noarch.rpm",
  "notes.txt",
]);
const copy = jest.fn(async () => {});
const createDirectory = jest.fn(async () => {});
const removePath = jest.fn(async () => {});
const write = jest.fn(async () => {});
const execute = jest.fn(async (command) => {
  if (command === "rpm") return { stdout: "Signature, key ID: OK", stderr: "" };
  if (command === "sha256sum") return { stdout: "checksums\n" };
  return { stdout: "armored-key" };
});
const executeInteractive = jest.fn(async () => {});
jest.unstable_mockModule("node:fs/promises", () => ({
  cp: copy,
  mkdir: createDirectory,
  readdir: list,
  rm: removePath,
  writeFile: write,
}));
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    env: readEnv,
    repoRoot: "/repo",
    run: execute,
    runInteractive: executeInteractive,
  }))()["repoRoot"],
}));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: readEnv,
    repoRoot: "/repo",
    run: execute,
    runInteractive: executeInteractive,
  }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({
  default: (() => ({
    env: readEnv,
    repoRoot: "/repo",
    run: execute,
    runInteractive: executeInteractive,
  }))()["run"],
}));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({
    env: readEnv,
    repoRoot: "/repo",
    run: execute,
    runInteractive: executeInteractive,
  }))()["runInteractive"],
}));
const { default: signRepository } = await import("../../src/sign/repository.mjs");

const reset = () => {
  for (const key of Object.keys(settings)) delete settings[key];
  settings.RPM_SIGNING_KEY = "release-key";
  for (const method of [
    readEnv,
    list,
    copy,
    createDirectory,
    removePath,
    write,
    execute,
    executeInteractive,
  ])
    method.mockClear();
  list.mockResolvedValue([
    "glusterfs-11.2.x86_64.rpm",
    "glusterfs-selinux-11.2.noarch.rpm",
    "notes.txt",
  ]);
  execute.mockImplementation(async (command) => {
    if (command === "rpm") return { stdout: "Signature, key ID: OK", stderr: "" };
    if (command === "sha256sum") return { stdout: "checksums\n" };
    return { stdout: "armored-key" };
  });
};
reset();
afterEach(reset);

test("signs RPMs, verifies signatures, writes checksums, and copies the stable repository", async () => {
  settings.RPM_SIGNING_PASSPHRASE_FILE = "/secrets/passphrase";
  const environment = { GPG_TTY: "terminal", EXISTING: "value" };
  const log = jest.fn();
  await signRepository("/version", "/stable", { root: "/repo", environment, log });
  expect(executeInteractive).toHaveBeenCalledTimes(5);
  expect(executeInteractive.mock.calls[0][1][0]).toBe("--define");
  expect(executeInteractive.mock.calls[0][1][1]).toContain("--passphrase-file /secrets/passphrase");
  expect(execute).toHaveBeenCalledWith(
    "rpm",
    ["--checksig", "--verbose", "glusterfs-selinux-11.2.noarch.rpm"],
    { cwd: "/version", capture: true },
  );
  expect(write).toHaveBeenCalledWith(path.join("/version", "SHA256SUMS"), "checksums\n");
  expect(removePath).toHaveBeenCalledWith("/stable", { recursive: true, force: true });
  expect(copy).toHaveBeenCalledWith("/version", "/stable", { recursive: true });
  expect(write).toHaveBeenCalledWith(
    path.join("/repo", "artifacts/keys/RPM-GPG-KEY-ELIWARE-GLUSTER"),
    "armored-key",
  );
  expect(environment.GPG_TTY).toBe("terminal");
  expect(log).toHaveBeenCalledWith("Signed repositories with release-key");
});

test("uses default signing flags when no passphrase file is set", async () => {
  await signRepository("/version", "/stable", { root: "/repo", environment: {}, log: jest.fn() });
  expect(executeInteractive.mock.calls[0][1][1]).not.toContain("--passphrase-file");
  expect(executeInteractive.mock.calls[3][1]).not.toContain("--passphrase-file");
});

test("requires a signing key and an installable SELinux RPM", async () => {
  delete settings.RPM_SIGNING_KEY;
  await expect(signRepository("/version", "/stable", { log: jest.fn() })).rejects.toThrow(
    "set RPM_SIGNING_KEY",
  );
  settings.RPM_SIGNING_KEY = "release-key";
  list.mockResolvedValue(["glusterfs.rpm"]);
  await expect(signRepository("/version", "/stable", { log: jest.fn() })).rejects.toThrow(
    "missing installable glusterfs-selinux RPM",
  );
});

test("rejects an RPM whose signature does not verify", async () => {
  execute.mockImplementation(async (command) =>
    command === "rpm" ? { stdout: "Signature: NOT OK", stderr: "" } : { stdout: "" },
  );
  await expect(signRepository("/version", "/stable", { log: jest.fn() })).rejects.toThrow(
    "RPM signature missing or invalid: glusterfs-11.2.x86_64.rpm",
  );
});

test("uses the default repository paths and module dependencies", async () => {
  const args = [process.argv[2], process.argv[3]];
  process.argv[2] = undefined;
  process.argv[3] = undefined;
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  try {
    await signRepository();
  } finally {
    process.argv[2] = args[0];
    process.argv[3] = args[1];
    output.mockRestore();
  }
  const defaultRoot = path.join("/repo", "artifacts/el10/x86_64/stable");
  expect(list).toHaveBeenCalledWith(defaultRoot);
  expect(removePath).toHaveBeenCalledWith(defaultRoot, { recursive: true, force: true });
});
