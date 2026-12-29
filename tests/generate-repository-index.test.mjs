import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const root = path.join("/", "repository");
const files = new Map([
  [path.join(root, "alpha.rpm"), "rpm payload"],
  [path.join(root, "beta.deb"), "deb payload"],
  [path.join(root, "readme.txt"), "plain file"],
  [path.join(root, ".private"), "hidden"],
  [path.join(root, "publication.lock"), "ignored"],
  [path.join(root, ".generations"), "ignored"],
  [path.join(root, "repository-index.json"), "ignored"],
  [path.join(root, "metadata.json"), "valid metadata"],
  [path.join(root, "provenance.json"), "invalid metadata"],
  [path.join(root, "child dir", "nested file.txt"), "nested"],
]);
const directories = new Set([root, path.join(root, "child dir"), path.join(root, "metadata")]);
const directoryEntries = new Map([
  [
    root,
    [
      ".private",
      ".generations",
      "publication.lock",
      "repository-index.json",
      "child dir",
      "alpha.rpm",
      "beta.deb",
      "metadata",
      "metadata.json",
      "provenance.json",
      "readme.txt",
    ].map((name) => ({ name })),
  ],
  [path.join(root, "child dir"), [{ name: "nested file.txt" }]],
  [path.join(root, "metadata"), []],
]);
const readdir = jest.fn(async (directory) => directoryEntries.get(directory) ?? []);
const lstat = jest.fn(async (file) => ({
  isSymbolicLink: () => false,
  isDirectory: () => directories.has(file),
  size: files.get(file)?.length ?? 0,
  mtime: new Date("2026-11-27T12:30:45.123Z"),
}));
const createReadStream = jest.fn((file) => ({
  on(event, callback) {
    if (event === "data") callback(Buffer.from(files.get(file) ?? ""));
    return this;
  },
  once(event, callback) {
    if (event === "end") callback();
    return this;
  },
}));
const readMetadata = jest.fn(async (file) => {
  if (file === path.join(root, "metadata.json")) return { description: "metadata record" };
  throw Object.assign(new Error(`optional metadata unavailable: ${file}`), { code: "ENOENT" });
});
const writeMetadata = jest.fn(async () => {});
jest.unstable_mockModule("node:fs", () => ({ createReadStream }));
jest.unstable_mockModule("node:fs/promises", () => ({ readdir, lstat, readlink: jest.fn() }));
jest.unstable_mockModule("../src/metadata/io/read.mjs", () => ({
  default: (() => ({ readMetadata, writeMetadata }))()["readMetadata"],
}));
jest.unstable_mockModule("../src/metadata/io/write.mjs", () => ({
  default: (() => ({ readMetadata, writeMetadata }))()["writeMetadata"],
}));
const { default: generateRepositoryIndex } = await import("../src/generate-repository-index.mjs");

afterEach(() => {
  for (const method of [readdir, lstat, createReadStream, readMetadata, writeMetadata])
    method.mockClear();
  readdir.mockImplementation(async (directory) => directoryEntries.get(directory) ?? []);
  lstat.mockImplementation(async (file) => ({
    isSymbolicLink: () => false,
    isDirectory: () => directories.has(file),
    size: files.get(file)?.length ?? 0,
    mtime: new Date("2026-11-27T12:30:45.123Z"),
  }));
  createReadStream.mockImplementation((file) => ({
    on(event, callback) {
      if (event === "data") callback(Buffer.from(files.get(file) ?? ""));
      return this;
    },
    once(event, callback) {
      if (event === "end") callback();
      return this;
    },
  }));
  readMetadata.mockImplementation(async (file) => {
    if (file === path.join(root, "metadata.json")) return { description: "metadata record" };
    throw Object.assign(new Error(`optional metadata unavailable: ${file}`), { code: "ENOENT" });
  });
});

test("writes a recursive index with hashes, package details, and optional metadata", async () => {
  const log = jest.fn();
  await generateRepositoryIndex(root, undefined, {
    now: () => new Date("2026-11-27T12:30:45.123Z"),
    log,
  });

  expect(writeMetadata).toHaveBeenCalledWith(
    path.join(root, "metadata", "repository-index.json"),
    expect.objectContaining({ schema: 1, generated: "2026-11-27T12:30:45Z" }),
    { atomic: true, required: ["schema", "generated", "directories"] },
  );
  const index = writeMetadata.mock.calls[0][1];
  expect(index.directories["/"].metadata).toEqual({ description: "metadata record" });
  const rootEntries = index.directories["/"].entries;
  expect(rootEntries.map((entry) => entry.name)).toEqual([
    "child dir",
    "metadata",
    "alpha.rpm",
    "beta.deb",
    "metadata.json",
    "provenance.json",
    "readme.txt",
  ]);
  expect(rootEntries.find((entry) => entry.name === "alpha.rpm")).toEqual(
    expect.objectContaining({
      href: "/alpha.rpm",
      package: { format: "rpm", filename: "alpha.rpm" },
      sha256: expect.any(String),
    }),
  );
  expect(rootEntries.find((entry) => entry.name === "beta.deb").package).toEqual({
    format: "deb",
    filename: "beta.deb",
  });
  expect(rootEntries.find((entry) => entry.name === "child dir")).toEqual(
    expect.objectContaining({ type: "directory", size: null, href: "/child%20dir/" }),
  );
  expect(index.directories["/child dir/"].entries[0].href).toBe("/child dir/nested%20file.txt");
  expect(log).toHaveBeenCalledWith("Generated repository index with 3 directories");
});

test("uses default dependencies and output when callers omit options", async () => {
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await generateRepositoryIndex(root);
  expect(writeMetadata).toHaveBeenCalledWith(
    path.join(root, "metadata", "repository-index.json"),
    expect.any(Object),
    expect.any(Object),
  );
  output.mockRestore();
});

test("requires the repository root", async () => {
  await expect(generateRepositoryIndex("")).rejects.toThrow("missing --root");
});

test("rejects a file stream error while hashing", async () => {
  const streamError = new Error("read failed");
  const brokenStream = {
    on() {
      return {
        once: (event, callback) => {
          if (event === "error") callback(streamError);
        },
      };
    },
    once: (event, callback) => {
      if (event === "error") callback(streamError);
    },
  };
  await expect(
    generateRepositoryIndex(root, "/output.json", { createReadStream: () => brokenStream }),
  ).rejects.toMatchObject({
    message: `Could not hash repository file ${path.join(root, "alpha.rpm")}: read failed`,
    cause: streamError,
  });
});

test("adds the directory path when reading a repository directory fails", async () => {
  const failure = new Error("permission denied");
  readdir.mockRejectedValueOnce(failure);

  await expect(generateRepositoryIndex(root)).rejects.toMatchObject({
    message: `Could not read repository directory ${root}: permission denied`,
    cause: failure,
  });
});

test("adds the path when inspecting a repository entry fails", async () => {
  const failure = new Error("device error");
  lstat.mockRejectedValueOnce(failure);

  await expect(generateRepositoryIndex(root)).rejects.toMatchObject({
    message: `Could not inspect repository path ${path.join(root, "child dir")}: device error`,
    cause: failure,
  });
});

test("logs errors while reading optional metadata", async () => {
  const failure = new Error("invalid metadata");
  readMetadata.mockRejectedValueOnce(failure);
  const log = jest.fn();

  await generateRepositoryIndex(root, undefined, { log });

  expect(log).toHaveBeenCalledWith(
    `Could not read optional repository metadata ${path.join(root, "validation.json")}: invalid metadata`,
  );
});

test("adds the output path when writing the repository index fails", async () => {
  const failure = new Error("disk full");
  writeMetadata.mockRejectedValueOnce(failure);

  await expect(generateRepositoryIndex(root, "/output.json")).rejects.toMatchObject({
    message: "Could not write repository index /output.json: disk full",
    cause: failure,
  });
});
