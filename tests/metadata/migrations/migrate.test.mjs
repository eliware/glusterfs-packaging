import { afterEach, beforeEach, test, expect, jest } from "@jest/globals";

const fs = { readdir: jest.fn(async () => []) };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: migrateMetadata } = await import("../../../src/metadata/migrations/migrate.mjs");

beforeEach(() => {
  fs.readdir.mockReset().mockResolvedValue([]);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("returns an unchanged document when no migration applies", async () => {
  const value = { metadata_version: "15.2.0", catalog: [] };
  await expect(migrateMetadata(value)).resolves.toEqual({ document: value, changed: false });
});

test("rejects invalid, legacy, missing, and newer metadata versions", async () => {
  for (const value of [null, "document", []])
    await expect(migrateMetadata(value)).rejects.toThrow("metadata document must be an object");
  await expect(migrateMetadata({ meta_version: 1 })).rejects.toThrow(
    "metadata document uses legacy meta_version",
  );
  await expect(migrateMetadata({})).rejects.toThrow("metadata version is missing");
  await expect(migrateMetadata({ metadata_version: "16.0.1" }, "catalog")).rejects.toThrow(
    "catalog metadata version 16.0.1 is newer than package version 16.0.0",
  );
});

test("filters and sorts migration names before checking their versions", async () => {
  fs.readdir.mockResolvedValueOnce([
    "notes.txt",
    "20.0.0.mjs",
    "1.0.0.mjs",
    "15.2.0.mjs",
    "not-a-version.mjs",
  ]);
  const value = { metadata_version: "15.2.0" };
  const loadMigration = jest.fn();
  await expect(
    migrateMetadata(value, "catalog", {
      migrationsDirectory: "/virtual/migrations",
      loadMigration,
    }),
  ).resolves.toEqual({ document: value, changed: false });
  expect(loadMigration).not.toHaveBeenCalled();
});

test("runs ordered migrations and updates the metadata version", async () => {
  fs.readdir.mockResolvedValueOnce(["2.0.0.mjs", "1.0.0.mjs"]);
  const loadMigration = jest.fn(async (url) => {
    if (url.endsWith("1.0.0.mjs"))
      return { migrate: async (document) => ({ ...document, first: true }) };
    return { migrate: async (document) => ({ ...document, second: true }) };
  });
  await expect(
    migrateMetadata({ metadata_version: "0.9.0", name: "catalog" }, "catalog", {
      migrationsDirectory: "/virtual/migrations",
      loadMigration,
    }),
  ).resolves.toEqual({
    document: { metadata_version: "2.0.0", name: "catalog", first: true, second: true },
    changed: true,
  });
  expect(loadMigration).toHaveBeenCalledTimes(2);
});

test("rejects a migration without a migrate function", async () => {
  fs.readdir.mockResolvedValueOnce(["2.0.0.mjs"]);
  await expect(
    migrateMetadata({ metadata_version: "1.0.0" }, "catalog", {
      migrationsDirectory: "/virtual/migrations",
      loadMigration: async () => ({}),
    }),
  ).rejects.toThrow("migration 2.0.0.mjs does not export migrate()");
});

test("loads migration modules from the configured migration directory", async () => {
  fs.readdir.mockResolvedValueOnce(["2.0.0.mjs"]);
  await expect(migrateMetadata({ metadata_version: "1.0.0" })).rejects.toThrow(/2\.0\.0\.mjs/);
});

test("rejects migrations that return a non-object document", async () => {
  fs.readdir.mockResolvedValueOnce(["2.0.0.mjs"]);
  await expect(
    migrateMetadata({ metadata_version: "1.0.0" }, "catalog", {
      migrationsDirectory: "/virtual/migrations",
      loadMigration: async () => ({ migrate: async () => [] }),
    }),
  ).rejects.toThrow("migration 2.0.0.mjs returned an invalid document");
});

test("continues without migrations when the migration folder cannot be read", async () => {
  fs.readdir.mockRejectedValueOnce(new Error("directory missing"));
  const value = { metadata_version: "15.2.0" };
  await expect(migrateMetadata(value)).resolves.toEqual({ document: value, changed: false });
});
