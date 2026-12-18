import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const access = jest.fn(async () => {
  throw new Error("not found");
});
const copy = jest.fn(async () => {});
const createDir = jest.fn(async () => {});
const makeTempDir = jest.fn(async () => "/tmp/provenance-stage");
const list = jest.fn(async (directory) =>
  directory === path.join("/output", "assets")
    ? ["publication.log", "old.sig", "new.bin"]
    : ["old.sig", "new.bin"],
);
const read = jest.fn(async () => JSON.stringify({ record: { package: "gluster" } }));
const removePath = jest.fn(async () => {});
const write = jest.fn(async () => {});
const executeInteractive = jest.fn(async () => {});
jest.unstable_mockModule("node:fs/promises", () => ({
  access,
  cp: copy,
  mkdir: createDir,
  mkdtemp: makeTempDir,
  readdir: list,
  readFile: read,
  rm: removePath,
  writeFile: write,
}));
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    repoRoot: "/repo",
    runInteractive: executeInteractive,
  }))()["repoRoot"],
}));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({
    repoRoot: "/repo",
    runInteractive: executeInteractive,
  }))()["runInteractive"],
}));
const { default: writePackageProvenance } = await import("../../src/write/package-provenance.mjs");

const reset = () => {
  for (const method of [
    access,
    copy,
    createDir,
    makeTempDir,
    list,
    read,
    removePath,
    write,
    executeInteractive,
  ])
    method.mockClear();
  access.mockRejectedValue(new Error("not found"));
  copy.mockResolvedValue(undefined);
  createDir.mockResolvedValue(undefined);
  makeTempDir.mockResolvedValue("/tmp/provenance-stage");
  list.mockImplementation(async (directory) =>
    directory === path.join("/output", "assets")
      ? ["publication.log", "old.sig", "new.bin"]
      : ["old.sig", "new.bin"],
  );
  read.mockResolvedValue(JSON.stringify({ record: { package: "gluster" } }));
  removePath.mockResolvedValue(undefined);
  write.mockResolvedValue(undefined);
  executeInteractive.mockResolvedValue(undefined);
};
reset();
afterEach(reset);

test("stages the package tree and assets before writing final provenance", async () => {
  const outputDir = "/output";
  const log = jest.fn();
  await writePackageProvenance(
    {
      outputDir,
      packageRoot: "/package",
      recordFile: "/output/provenance.json",
      format: "rpm",
      assets: [["signature", "/provided/new.bin"]],
    },
    { root: "/repo", log, tempRoot: "/tmp" },
  );
  const stage = "/tmp/provenance-stage";
  expect(copy).toHaveBeenCalledWith("/package", path.join(stage, "payload"), { recursive: true });
  for (const excluded of [
    "assets",
    "provenance.json",
    "provenance.json.asc",
    "checksums.sha256",
    "validation.json",
    "container-validation.json",
  ])
    expect(removePath).toHaveBeenCalledWith(path.join(stage, "payload", excluded), {
      recursive: true,
      force: true,
    });
  expect(read).toHaveBeenCalledWith("/output/provenance.json", "utf8");
  expect(write).toHaveBeenCalledWith(
    path.join(stage, "record.json"),
    '{\n  "package": "gluster"\n}\n',
  );
  expect(executeInteractive.mock.calls[0][1]).toEqual([
    path.join("/repo", "bin/write-provenance.mjs"),
    "--output-dir",
    outputDir,
    "--record-json",
    path.join(stage, "record.json"),
    "--tree-root",
    path.join(stage, "payload"),
    "--asset",
    "signature",
    path.join(stage, "assets", "new.bin"),
    "--asset",
    "old.sig",
    path.join(stage, "assets", "old.sig"),
  ]);
  expect(executeInteractive).toHaveBeenCalledWith("node", expect.any(Array), { env: process.env });
  expect(removePath).toHaveBeenLastCalledWith(stage, { recursive: true, force: true });
  expect(log).toHaveBeenCalledWith("Rebuilt final rpm package provenance in /output");
});

test("skips existing generated assets and keeps a direct record file", async () => {
  list.mockRejectedValueOnce(new Error("assets directory missing")).mockResolvedValueOnce([]);
  await writePackageProvenance(
    { outputDir: "/output", packageRoot: "/package", recordFile: "/record.json", format: "deb" },
    { root: "/repo", log: jest.fn(), tempRoot: "/tmp" },
  );
  expect(read).not.toHaveBeenCalled();
  expect(executeInteractive.mock.calls[0][1]).toContain("/record.json");
});

test("requires output, package, and supported format options", async () => {
  await expect(writePackageProvenance()).rejects.toThrow("missing --output-dir");
  await expect(writePackageProvenance({ outputDir: "/output" })).rejects.toThrow(
    "missing --package-root",
  );
  await expect(
    writePackageProvenance({ outputDir: "/output", packageRoot: "/package" }),
  ).rejects.toThrow("missing --format");
  await expect(
    writePackageProvenance({ outputDir: "/output", packageRoot: "/package", format: "source" }),
  ).rejects.toThrow("unsupported format: source");
  expect(makeTempDir).not.toHaveBeenCalled();
});

test.each([{ asset: ["", "/provided/file"] }, { asset: ["label", ""] }])(
  "rejects incomplete assets",
  async ({ asset }) => {
    await expect(
      writePackageProvenance(
        { outputDir: "/output", packageRoot: "/package", format: "rpm", assets: [asset] },
        { root: "/repo", log: jest.fn(), tempRoot: "/tmp" },
      ),
    ).rejects.toThrow("--asset requires LABEL FILE");
    expect(removePath).toHaveBeenLastCalledWith("/tmp/provenance-stage", {
      recursive: true,
      force: true,
    });
  },
);

test("rejects duplicate asset names and cleans the staging directory", async () => {
  access.mockResolvedValueOnce(undefined);
  await expect(
    writePackageProvenance(
      {
        outputDir: "/output",
        packageRoot: "/package",
        format: "deb",
        assets: [["signature", "/provided/new.bin"]],
      },
      { root: "/repo", log: jest.fn(), tempRoot: "/tmp" },
    ),
  ).rejects.toThrow("duplicate provenance asset basename: new.bin");
  expect(removePath).toHaveBeenLastCalledWith("/tmp/provenance-stage", {
    recursive: true,
    force: true,
  });
});

test("uses module dependencies when callers omit overrides", async () => {
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await writePackageProvenance(
    {
      outputDir: "/output",
      packageRoot: "/package",
      recordFile: "/record.json",
      format: "deb",
    },
    { tempRoot: "/tmp" },
  );
  expect(makeTempDir).toHaveBeenCalledWith(path.join("/tmp", "gluster-package-provenance-"));
  expect(output).toHaveBeenCalledWith("Rebuilt final deb package provenance in /output");
  output.mockRestore();
});
