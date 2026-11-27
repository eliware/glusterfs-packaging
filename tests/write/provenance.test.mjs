import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const directory = (name) => ({ name, isDirectory: () => true, isFile: () => false });
const file = (name) => ({ name, isDirectory: () => false, isFile: () => true });
const trees = new Map([
  ["/tree", [directory("nested"), file("top.txt")]],
  [path.join("/tree", "nested"), [file("deep.bin")]],
  ["/root-tree", [file("root.txt"), directory("folder")]],
  [path.join("/root-tree", "folder"), [file("nested.txt")]],
]);
const readEnv = jest.fn((name, fallback = "") => settings[name] ?? fallback);
const copy = jest.fn(async () => {});
const createDir = jest.fn(async () => {});
const readFile = jest.fn(async (filePath) =>
  filePath === "/record.json" ? Buffer.from('{"build":"run-1"}') : Buffer.from(filePath),
);
const readDir = jest.fn(async (directoryPath) => trees.get(directoryPath) ?? []);
const stat = jest.fn(async () => ({ isFile: () => true }));
const writeFile = jest.fn(async () => {});
const executeInteractive = jest.fn(async () => {});
jest.unstable_mockModule("node:fs/promises", () => ({
  cp: copy,
  mkdir: createDir,
  readFile,
  readdir: readDir,
  stat,
  writeFile,
}));
jest.unstable_mockModule("../../src/lib.mjs", () => ({
  env: readEnv,
  runInteractive: executeInteractive,
}));
const { default: writeProvenance } = await import("../../src/write/provenance.mjs");

const reset = () => {
  for (const key of Object.keys(settings)) delete settings[key];
  for (const method of [
    readEnv,
    copy,
    createDir,
    readFile,
    readDir,
    stat,
    writeFile,
    executeInteractive,
  ])
    method.mockClear();
  readFile.mockImplementation(async (filePath) =>
    filePath === "/record.json" ? Buffer.from('{"build":"run-1"}') : Buffer.from(filePath),
  );
  readDir.mockImplementation(async (directoryPath) => trees.get(directoryPath) ?? []);
  stat.mockResolvedValue({ isFile: () => true });
};
reset();
afterEach(reset);

test("writes checksums and provenance for assets and nested trees", async () => {
  settings.PROVENANCE_SIGNING_KEY = "provenance-key";
  settings.PROVENANCE_PASSPHRASE_FILE = "/secret/passphrase";
  const environment = { GPG_TTY: "terminal", KEEP: "value" };
  const log = jest.fn();
  const outputDir = "/output";
  await writeProvenance(
    {
      outputDir,
      recordFile: "/record.json",
      assets: [["signature", "/source/signature.asc"]],
      trees: [["container", "/tree"]],
      treeRoots: ["/root-tree"],
    },
    {
      environment,
      now: () => new Date("2026-11-27T12:30:45.123Z"),
      log,
    },
  );
  const provenanceFile = path.join(outputDir, "provenance.json");
  const provenance = JSON.parse(
    writeFile.mock.calls.find(([fileName]) => fileName === provenanceFile)[1],
  );
  expect(provenance.record).toEqual({ build: "run-1" });
  expect(provenance.generated).toBe("2026-11-27T12:30:45Z");
  expect(provenance.files.map((entry) => entry.path)).toEqual([
    "assets/signature.asc",
    "container/nested/deep.bin",
    "container/top.txt",
    "folder/nested.txt",
    "root.txt",
  ]);
  expect(provenance.files.every((entry) => entry.size > 0 && entry.sha256)).toBe(true);
  expect(writeFile).toHaveBeenCalledWith(
    path.join(outputDir, "checksums.sha256"),
    expect.stringContaining("assets/signature.asc"),
  );
  expect(executeInteractive.mock.calls[0][1]).toContain("/secret/passphrase");
  expect(executeInteractive.mock.calls[0][2]).toEqual({ env: { KEEP: "value" } });
  expect(environment.GPG_TTY).toBe("terminal");
  expect(log).toHaveBeenCalledWith("Wrote provenance record with 5 files to /output");
});

test.each([
  [{ outputDir: "", recordFile: "/record.json" }],
  [{ outputDir: "/output", recordFile: "" }],
])("requires output and record paths", async (input) => {
  await expect(writeProvenance(input)).rejects.toThrow("usage: write-provenance.mjs");
});

test("rejects a missing options object", async () => {
  await expect(writeProvenance()).rejects.toThrow("usage: write-provenance.mjs");
});

test.each([
  { assets: [["", "/source/file"]] },
  { assets: [["file", ""]] },
  { trees: [["", "/source/tree"]] },
  { trees: [["tree", ""]] },
])("rejects incomplete asset or tree inputs: %j", async (input) => {
  await expect(
    writeProvenance(
      { outputDir: "/out", recordFile: "/record.json", ...input },
      { log: jest.fn() },
    ),
  ).rejects.toThrow(/requires/);
});

test("rejects non-file assets and unsupported entries in both tree modes", async () => {
  stat.mockResolvedValueOnce({ isFile: () => false });
  await expect(
    writeProvenance(
      { outputDir: "/out", recordFile: "/record.json", assets: [["asset", "/asset"]] },
      { log: jest.fn() },
    ),
  ).rejects.toThrow("asset is not a file");
  const unsupported = { name: "device", isDirectory: () => false, isFile: () => false };
  readDir.mockResolvedValueOnce([unsupported]);
  await expect(
    writeProvenance(
      { outputDir: "/out", recordFile: "/record.json", trees: [["tree", "/tree"]] },
      { log: jest.fn() },
    ),
  ).rejects.toThrow("provenance tree contains unsupported entry");
  readDir.mockResolvedValueOnce([unsupported]);
  await expect(
    writeProvenance(
      { outputDir: "/out", recordFile: "/record.json", treeRoots: ["/root"] },
      { log: jest.fn() },
    ),
  ).rejects.toThrow("provenance tree contains unsupported entry");
});

test("allows explicitly unsigned provenance and rejects unsigned output by default", async () => {
  await expect(
    writeProvenance({ outputDir: "/out", recordFile: "/record.json" }, { log: jest.fn() }),
  ).rejects.toThrow("set PROVENANCE_SIGNING_KEY or explicitly allow unsigned provenance");
  settings.PROVENANCE_ALLOW_UNSIGNED = "1";
  const warn = jest.fn();
  await writeProvenance(
    { outputDir: "/out", recordFile: "/record.json" },
    { warn, log: jest.fn() },
  );
  expect(warn).toHaveBeenCalledWith("Writing explicitly unsigned provenance");
  expect(executeInteractive).not.toHaveBeenCalled();
});

test("uses the default dependencies and signing options when callers omit them", async () => {
  settings.APT_SIGNING_KEY = "apt-key";
  const log = jest.spyOn(console, "log").mockImplementation(() => {});
  await writeProvenance({ outputDir: "/out", recordFile: "/record.json" });
  expect(readFile).toHaveBeenCalledWith("/record.json", "utf8");
  expect(executeInteractive.mock.calls[0][1]).toContain("apt-key");
  expect(executeInteractive.mock.calls[0][1]).not.toContain("--passphrase-file");
  expect(log).toHaveBeenCalledWith("Wrote provenance record with 0 files to /out");
  log.mockRestore();
});
