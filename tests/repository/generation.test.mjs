import { expect, jest, test } from "@jest/globals";
import readPublishedGeneration from "../../src/repository/generation.mjs";

test("selects the newest valid generation directory", async () => {
  await expect(
    readPublishedGeneration({
      root: "/repo",
      list: jest.fn(async () => ["20261101T010000-old", "invalid", "20261102T010000-new"]),
      read: jest.fn(async () => JSON.stringify({ generation: "metadata" })),
    }),
  ).resolves.toBe("20261102T010000-new");
});

test("falls back to active metadata or unknown when discovery fails", async () => {
  const list = jest.fn(async () => {
    throw new Error("directory unavailable");
  });
  await expect(
    readPublishedGeneration({
      root: "/repo",
      list,
      read: jest.fn(async () => JSON.stringify({ generation: "metadata" })),
    }),
  ).resolves.toBe("metadata");
  await expect(
    readPublishedGeneration({ root: "/repo", list, read: jest.fn(async () => "{}") }),
  ).resolves.toBe("unknown");
  await expect(
    readPublishedGeneration({
      root: "/repo",
      list: jest.fn(async () => ["invalid"]),
      read: jest.fn(async () => {
        throw new Error("missing");
      }),
    }),
  ).resolves.toBe("unknown");
});

test("uses the active numeric generation with historical directories", async () => {
  await expect(
    readPublishedGeneration({
      root: "/repo",
      list: async () => ["20261101T010000-old", "6010111265668620288"],
      read: async () => '{"generation":"6010111265668620288"}',
    }),
  ).resolves.toBe("6010111265668620288");
});
