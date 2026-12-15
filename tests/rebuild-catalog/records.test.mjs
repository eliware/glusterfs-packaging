import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import { randomUUID } from "node:crypto";
import collectCatalogRecords from "../../src/rebuild-catalog/records.mjs";

test("uses default dependencies for a missing directory", async () => {
  await expect(collectCatalogRecords(path.join("missing-catalog", randomUUID()))).resolves.toEqual(
    [],
  );
});

const directory = (name) => ({ name, isDirectory: () => true, isFile: () => false });
const file = (name) => ({ name, isDirectory: () => false, isFile: () => true });

test("collects nested JSON records with catalog fields", async () => {
  const read = jest.fn(async () => ({
    channel: "stable",
    distribution: "centos",
    version: "11.2",
  }));
  const list = jest.fn(async (current) =>
    current === "/records"
      ? [directory("nested"), file("skip.txt")]
      : current === path.join("/records", "nested")
        ? [file("record.json")]
        : [],
  );
  await expect(collectCatalogRecords("/records", { list, read })).resolves.toEqual([
    { channel: "stable", distribution: "centos", version: "11.2" },
  ]);
  expect(read).toHaveBeenCalledTimes(1);
});

test("ignores missing roots and records without catalog fields", async () => {
  const missing = new Error("missing");
  missing.code = "ENOENT";
  await expect(
    collectCatalogRecords("/missing", { list: jest.fn().mockRejectedValue(missing) }),
  ).resolves.toEqual([]);
  await expect(
    collectCatalogRecords("/records", {
      list: jest.fn(async () => [file("record.json")]),
      read: jest.fn(async () => ({ channel: "stable" })),
    }),
  ).resolves.toEqual([]);
});

test("propagates directory errors other than missing roots", async () => {
  await expect(
    collectCatalogRecords("/records", { list: jest.fn().mockRejectedValue(new Error("denied")) }),
  ).rejects.toThrow("denied");
});
