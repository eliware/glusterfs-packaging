import { test, expect, jest } from "@jest/globals";
import path from "node:path";
import buildCatalogLists from "../../../src/write/catalog/lists.mjs";

test("builds stable, preview, package, and image lists from metadata", async () => {
  const stable = {
    channel: "stable",
    distribution: "debian",
    version: "1",
    built: "2026-01-02",
    package: { format: "deb", distribution: "debian" },
    image: { repository: "repo", digest: "sha256:stable" },
  };
  const preview = {
    channel: "preview",
    distribution: "ubuntu",
    version: "2",
    candidate: "c2",
    built: "2026-01-03",
    image: { repository: "repo", digest: "sha256:preview" },
  };
  const records = new Map([
    [path.posix.join("/root/metadata/records/stable", "one.json"), stable],
    [path.posix.join("/root/metadata/records/preview", "two.json"), preview],
  ]);
  const readdir = jest.fn(async (directory) => {
    if (directory.endsWith("/stable"))
      return [
        { name: "one.json", isDirectory: () => false },
        { name: "nested", isDirectory: () => true },
      ];
    if (directory.endsWith("/nested")) return [];
    if (directory.endsWith("/preview")) return [{ name: "two.json", isDirectory: () => false }];
    throw Object.assign(new Error("missing"), { code: "ENOENT" });
  });
  const readJson = async (file) =>
    records.get(file) ||
    (file.endsWith("catalog.json")
      ? { images: [stable.image] }
      : file.endsWith("packages.json")
        ? { packages: [stable] }
        : null);
  const result = await buildCatalogLists({
    root: "/root",
    channel: "preview",
    record: preview,
    readJson,
    readdir,
  });
  expect(result.stable).toBe(stable);
  expect(result.previews).toEqual([preview]);
  expect(result.packages).toEqual([stable]);
  expect(result.images).toHaveLength(2);
});

test("uses supplied records when no root exists", async () => {
  const stable = { channel: "stable", distribution: "debian", version: "1", built: "2026-01-01" };
  const result = await buildCatalogLists({
    root: "",
    channel: "stable",
    record: stable,
    readJson: jest.fn(),
    readdir: jest.fn(),
  });
  expect(result.stable).toBe(stable);
  expect(result.previews).toEqual([]);
  expect(result.packages).toEqual([]);
  expect(result.images).toEqual([]);
});

test("uses the supplied record for rootless preview catalogs", async () => {
  const preview = {
    channel: "preview",
    distribution: "debian",
    version: "1",
    candidate: "p1",
    built: "2026-01-01",
  };
  const result = await buildCatalogLists({
    root: "",
    channel: "preview",
    record: preview,
    readJson: jest.fn(),
    readdir: jest.fn(),
  });
  expect(result.previews).toEqual([preview]);
});

test("ignores unrelated and incomplete files and skips missing record folders", async () => {
  const records = new Map([
    ["/root/metadata/records/stable/partial.json", { channel: "stable", distribution: "debian" }],
  ]);
  const readdir = async (directory) => {
    if (directory.endsWith("/stable"))
      return [
        { name: "notes.txt", isDirectory: () => false },
        { name: "partial.json", isDirectory: () => false },
        { name: "missing", isDirectory: () => true },
      ];
    throw Object.assign(new Error("missing directory"), { code: "ENOENT" });
  };
  const result = await buildCatalogLists({
    root: "/root",
    channel: "preview",
    record: {},
    readJson: async (file) => records.get(file) || null,
    readdir,
  });
  expect(result).toEqual({ stable: null, previews: [], packages: [], images: [] });
});

test("rethrows directory errors other than a missing directory", async () => {
  const failure = Object.assign(new Error("permission denied"), { code: "EACCES" });
  await expect(
    buildCatalogLists({
      root: "/root",
      channel: "stable",
      record: {},
      readJson: jest.fn(),
      readdir: jest.fn(async () => {
        throw failure;
      }),
    }),
  ).rejects.toBe(failure);
});

test("sorts generated package records and rejects incomplete image metadata", async () => {
  const first = {
    channel: "stable",
    distribution: "debian",
    version: "1",
    generated: "2026-01-01",
    package: { format: "deb", distribution: "debian" },
    image: { repository: "repo", digest: "sha256:first" },
  };
  const second = {
    channel: "stable",
    distribution: "ubuntu",
    version: "2",
    generated: "2026-01-02",
    package: { format: "deb", distribution: "ubuntu" },
    image: { repository: "repo" },
  };
  const records = new Map([
    ["/root/metadata/records/stable/first.json", first],
    ["/root/metadata/records/stable/second.json", second],
  ]);
  const result = await buildCatalogLists({
    root: "/root",
    channel: "stable",
    record: first,
    readdir: async (directory) =>
      directory.endsWith("/stable")
        ? [
            { name: "first.json", isDirectory: () => false },
            { name: "second.json", isDirectory: () => false },
          ]
        : [],
    readJson: async (file) => records.get(file) || null,
  });
  expect(result.stable).toBe(second);
  expect(result.packages).toEqual([second, first]);
  expect(result.images).toEqual([first]);
});
