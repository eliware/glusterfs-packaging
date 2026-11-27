import { test, expect, jest } from "@jest/globals";
import writeCatalogDocument from "../../../../src/write/catalog/write/document.mjs";

jest.useFakeTimers();
jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

test("writes an atomic catalog with empty preview defaults", async () => {
  const mkdir = jest.fn(async () => {});
  const writeMetadata = jest.fn(async () => {});
  await writeCatalogDocument({
    output: "/repo/catalog.json",
    stable: null,
    previews: [],
    packages: [],
    images: [],
    mkdir,
    writeMetadata,
  });
  expect(mkdir).toHaveBeenCalledWith("/repo", { recursive: true });
  expect(writeMetadata).toHaveBeenCalledWith(
    "/repo/catalog.json",
    expect.objectContaining({
      stable: {},
      preview: { available: false, retention: 30, latest: null, items: [] },
    }),
    { atomic: true },
  );
});

test("uses the newest preview item", async () => {
  const preview = { candidate: "c1" };
  const writeMetadata = jest.fn(async () => {});
  await writeCatalogDocument({
    output: "catalog.json",
    publicationGeneration: "g1",
    stable: {},
    previews: [preview],
    packages: [],
    images: [],
    mkdir: async () => {},
    writeMetadata,
  });
  expect(writeMetadata.mock.calls[0][1].preview).toMatchObject({
    available: true,
    latest: preview,
  });
});
