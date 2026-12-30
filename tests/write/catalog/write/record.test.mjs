import { test, expect, jest } from "@jest/globals";
import writeCatalogRecord from "../../../../src/write/catalog/write/record.mjs";

test("writes stable records and returns for a missing root", async () => {
  const mkdir = jest.fn(async () => {});
  const writeMetadata = jest.fn(async () => {});
  const record = { distribution: "debian", version: "1" };
  await writeCatalogRecord({
    root: "/repo",
    channel: "stable",
    candidate: "c1",
    packageOnly: true,
    packageFormat: "deb",
    distribution: "debian",
    record,
    mkdir,
    writeMetadata,
  });
  expect(writeMetadata).toHaveBeenCalledTimes(2);
  await writeCatalogRecord({
    root: "",
    channel: "stable",
    candidate: "c1",
    record,
    mkdir,
    writeMetadata,
  });
  expect(writeMetadata).toHaveBeenCalledTimes(2);
});

test.each([
  [true, 2],
  [false, 1],
])("keeps preview package metadata separate when packageOnly is %s", async (packageOnly, count) => {
  const mkdir = jest.fn(async () => {});
  const writeMetadata = jest.fn(async () => {});
  await writeCatalogRecord({
    root: "/repo",
    channel: "preview",
    candidate: "c1",
    packageOnly,
    packageFormat: "deb",
    distribution: "debian",
    suite: "bookworm",
    record: {},
    mkdir,
    writeMetadata,
  });
  expect(writeMetadata).toHaveBeenCalledTimes(count);
});
