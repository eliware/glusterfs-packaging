import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import { randomUUID } from "node:crypto";
import collectFailureTargets from "../../src/rebuild-catalog/failures.mjs";

test("uses default dependencies for a missing directory", async () => {
  await expect(collectFailureTargets(path.join("missing-catalog", randomUUID()))).resolves.toEqual(
    new Map(),
  );
});

test("requires all target fields and accepts a missing timestamp", async () => {
  const records = [
    { lane: "lane" },
    { lane: "lane", distribution: "debian" },
    { lane: "lane", distribution: "debian", package_candidate: "candidate" },
  ];
  const result = await collectFailureTargets("root", {
    list: async () => [file("other.json"), ...records.map(() => file("failure-record.json"))],
    read: async () => "",
    parse: () => records.shift(),
  });
  expect(result).toEqual(new Map([["candidate:debian", null]]));
});

const directory = (name) => ({ name, isDirectory: () => true, isFile: () => false });
const file = (name) => ({ name, isDirectory: () => false, isFile: () => true });

test("collects nested package failure timestamps", async () => {
  const list = jest.fn(async (current) =>
    current === "/runs"
      ? [directory("run-1")]
      : current === path.join("/runs", "run-1")
        ? [file("failure-record.json")]
        : [],
  );
  const read = jest.fn(async () => "failure json");
  const parse = jest.fn(() => ({
    lane: "centos10-gluster",
    distribution: "centos-stream-10",
    package_candidate: "11.2",
    failed_at: "2026-12-01T15:00:00Z",
  }));
  await expect(collectFailureTargets("/runs", { list, read, parse })).resolves.toEqual(
    new Map([["11.2:centos-stream-10", "2026-12-01T15:00:00Z"]]),
  );
  expect(read).toHaveBeenCalledWith(path.join("/runs", "run-1", "failure-record.json"), "utf8");
});

test("ignores missing directories and records without a full target", async () => {
  const missing = new Error("missing");
  missing.code = "ENOENT";
  await expect(
    collectFailureTargets("/missing", { list: jest.fn().mockRejectedValue(missing) }),
  ).resolves.toEqual(new Map());
  const result = await collectFailureTargets("/runs", {
    list: jest.fn(async () => [file("failure-record.json")]),
    read: jest.fn(async () => "{}"),
    parse: JSON.parse,
  });
  expect(result).toEqual(new Map());
});

test("propagates directory read errors other than missing paths", async () => {
  await expect(
    collectFailureTargets("/runs", { list: jest.fn().mockRejectedValue(new Error("denied")) }),
  ).rejects.toThrow("denied");
});
