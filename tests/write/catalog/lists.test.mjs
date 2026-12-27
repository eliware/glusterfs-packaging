import { test, expect, jest } from "@jest/globals";
import path from "node:path";
import buildCatalogLists from "../../../src/write/catalog/lists.mjs";

test("combines publication records into catalog outputs", async () => {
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

test("selects rootless stable and preview records", async () => {
  const stable = {
    channel: "stable",
    distribution: "debian",
    version: "1",
    package: { format: "deb", distribution: "debian" },
    image: { repository: "repo", digest: "sha256:stable" },
  };
  const preview = { channel: "preview", distribution: "debian", version: "2", candidate: "p2" };
  const noFiles = jest.fn();
  await expect(
    buildCatalogLists({
      root: "",
      channel: "stable",
      record: stable,
      readJson: noFiles,
      readdir: noFiles,
    }),
  ).resolves.toMatchObject({ stable, previews: [], packages: [stable], images: [stable] });
  await expect(
    buildCatalogLists({
      root: "",
      channel: "preview",
      record: preview,
      readJson: noFiles,
      readdir: noFiles,
    }),
  ).resolves.toMatchObject({ stable: null, previews: [preview], packages: [], images: [] });
  await expect(
    buildCatalogLists({
      root: "",
      channel: "other",
      record: {},
      readJson: noFiles,
      readdir: noFiles,
    }),
  ).resolves.toEqual({ stable: null, previews: [], packages: [], images: [] });
});

test("handles prior catalogs without package or image arrays", async () => {
  await expect(
    buildCatalogLists({
      root: "/root",
      channel: "other",
      record: {},
      readJson: async () => null,
      readdir: async () => [],
    }),
  ).resolves.toEqual({ stable: null, previews: [], packages: [], images: [] });
});
