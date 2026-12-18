import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";
const fs = {
  copyFile: jest.fn(async () => {}),
  mkdir: jest.fn(async () => {}),
  readdir: jest.fn(async (directory) =>
    directory === "/version" ? ["default.rpm"] : ["default.rpm"],
  ),
  writeFile: jest.fn(async () => {}),
};
const lib = {
  repoRoot: "/repo",
  exists: jest.fn(async () => true),
  remove: jest.fn(async () => {}),
  run: jest.fn(async () => ({ stdout: "default checksum\n" })),
  runInteractive: jest.fn(async () => {}),
};
jest.unstable_mockModule("node:fs/promises", () => fs);
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({
  execFileAsync: (() => lib)()["execFileAsync"],
  repoRoot: (() => lib)()["repoRoot"],
}));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({ default: (() => lib)()["env"] }));
jest.unstable_mockModule("../../src/lib/required.mjs", () => ({
  default: (() => lib)()["required"],
}));
jest.unstable_mockModule("../../src/lib/exists.mjs", () => ({ default: (() => lib)()["exists"] }));
jest.unstable_mockModule("../../src/lib/ensure-dir.mjs", () => ({
  default: (() => lib)()["ensureDir"],
}));
jest.unstable_mockModule("../../src/lib/remove.mjs", () => ({ default: (() => lib)()["remove"] }));
jest.unstable_mockModule("../../src/lib/copy.mjs", () => ({ default: (() => lib)()["copy"] }));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({ default: (() => lib)()["run"] }));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => lib)()["runInteractive"],
}));
jest.unstable_mockModule("../../src/lib/command-exists.mjs", () => ({
  default: (() => lib)()["commandExists"],
}));
jest.unstable_mockModule("../../src/lib/parse-env-file.mjs", () => ({
  default: (() => lib)()["parseEnvFile"],
}));
jest.unstable_mockModule("../../src/lib/temp-dir.mjs", () => ({
  default: (() => lib)()["tempDir"],
}));
jest.unstable_mockModule("../../src/lib/files.mjs", () => ({ default: (() => lib)()["files"] }));
jest.unstable_mockModule("../../src/lib/atomic-write.mjs", () => ({
  default: (() => lib)()["atomicWrite"],
}));
const { default: makeRepository } = await import("../../src/make/repository.mjs");

afterEach(() => {
  for (const method of Object.values(fs)) method.mockClear();
  for (const method of Object.values(lib)) if (jest.isMockFunction(method)) method.mockClear();
});

const dependencies = (overrides = {}) => ({
  copy: jest.fn(async () => {}),
  createDirectory: jest.fn(async () => {}),
  list: jest.fn(async (directory) =>
    directory === "/version" ? ["gluster.rpm", "ignored.txt"] : ["gluster.rpm"],
  ),
  write: jest.fn(async () => {}),
  has: jest.fn(async () => true),
  removePath: jest.fn(async () => {}),
  execute: jest.fn(async () => ({ stdout: "checksum  gluster.rpm\n" })),
  executeInteractive: jest.fn(async () => {}),
  log: jest.fn(),
  ...overrides,
});

test("generates metadata and checksums for version and stable repositories", async () => {
  const deps = dependencies({
    copy: jest.fn(async (source) => {
      if (source.endsWith("ignored.txt")) throw new Error("metadata is generated later");
    }),
  });

  await makeRepository("/version", "/stable", deps);

  expect(deps.executeInteractive).toHaveBeenNthCalledWith(1, "createrepo_c", [
    "--update",
    "/version",
  ]);
  expect(deps.removePath).toHaveBeenCalledWith("/stable");
  expect(deps.copy).toHaveBeenCalledTimes(2);
  expect(deps.executeInteractive).toHaveBeenNthCalledWith(2, "createrepo_c", [
    "--update",
    "/stable",
  ]);
  expect(deps.execute).toHaveBeenCalledTimes(2);
  expect(deps.write).toHaveBeenNthCalledWith(
    1,
    path.join("/version", "SHA256SUMS"),
    "checksum  gluster.rpm\n",
  );
  expect(deps.write).toHaveBeenNthCalledWith(
    2,
    path.join("/stable", "SHA256SUMS"),
    "checksum  gluster.rpm\n",
  );
  expect(deps.log).toHaveBeenCalledWith("Repository metadata generated for /version");
});

test("uses the module dependencies when callers omit overrides", async () => {
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await makeRepository("/version", "/stable");
  expect(fs.mkdir).toHaveBeenCalledWith("/stable", { recursive: true });
  expect(fs.writeFile).toHaveBeenCalledTimes(2);
  expect(output).toHaveBeenCalledWith("Repository metadata generated for /version");
  output.mockRestore();
});

test("uses repository defaults when directory arguments are omitted", async () => {
  const deps = dependencies();
  const expected = path.join("/repo", "artifacts/el10/x86_64/stable");
  const argument = process.argv[2];
  const stableArgument = process.argv[3];
  process.argv[2] = undefined;
  process.argv[3] = undefined;
  try {
    await makeRepository(undefined, undefined, deps);
  } finally {
    process.argv[2] = argument;
    process.argv[3] = stableArgument;
  }
  expect(deps.has).toHaveBeenCalledWith(expected);
  expect(deps.log).toHaveBeenCalledWith(`Repository metadata generated for ${expected}`);
});

test("rejects a missing package directory", async () => {
  const deps = dependencies({ has: jest.fn(async () => false) });
  await expect(makeRepository("/missing", "/stable", deps)).rejects.toThrow(
    "package directory does not exist: /missing",
  );
  expect(deps.executeInteractive).not.toHaveBeenCalled();
});

test.each(["/version", "/stable"])(
  "rejects a repository without RPM files in %s",
  async (emptyDir) => {
    const deps = dependencies({
      list: jest.fn(async (directory) =>
        directory === emptyDir ? ["readme.txt"] : ["gluster.rpm"],
      ),
    });
    await expect(makeRepository("/version", "/stable", deps)).rejects.toThrow(
      `no RPM files found in ${emptyDir}`,
    );
  },
);
