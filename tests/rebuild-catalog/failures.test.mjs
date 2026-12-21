import imageTarget from "../../src/rebuild-catalog/image-target.mjs";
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
    {
      lane: "lane",
      distribution: "debian",
      package_candidate: "candidate",
      version: "11",
      source: { commit: "abc" },
      failed_at: "now",
    },
  ];
  const result = await collectFailureTargets("root", {
    list: async () => [file("other.json"), ...records.map(() => file("failure-record.json"))],
    read: async () => "",
    parse: () => records.shift(),
  });
  expect(result).toEqual(
    new Map([
      [
        imageTarget({
          candidate: "candidate",
          distribution: "debian",
          version: "11",
          source: { commit: "abc" },
        }),
        "now",
      ],
    ]),
  );
});

const directory = (name) => ({ name, isDirectory: () => true, isFile: () => false });
const file = (name) => ({ name, isDirectory: () => false, isFile: () => true });

test("keeps the latest failure for each complete target", async () => {
  const base = {
    lane: "lane",
    distribution: "rocky",
    package_candidate: "candidate",
    version: "11",
    source: { commit: "abc" },
  };
  const records = [
    { ...base, failed_at: "2026-12-02" },
    { ...base, failed_at: "2026-12-01" },
    { ...base, failed_at: "2026-12-03" },
    { ...base, source: { commit: "def" }, failed_at: "2026-12-04" },
    { ...base, failed_at: null },
    { lane: "lane" },
  ];
  const result = await collectFailureTargets("/runs", {
    list: async () => records.map(() => file("failure-record.json")),
    read: async () => "",
    parse: () => records.shift(),
  });
  expect(result.get(imageTarget({ ...base, candidate: "candidate" }))).toBe("2026-12-03");
  expect(result.size).toBe(2);
});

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
    version: "11",
    source: { commit: "abc" },
    failed_at: "2026-12-01T15:00:00Z",
  }));
  await expect(collectFailureTargets("/runs", { list, read, parse })).resolves.toEqual(
    new Map([
      [
        imageTarget({
          candidate: "11.2",
          distribution: "centos-stream-10",
          version: "11",
          source: { commit: "abc" },
        }),
        "2026-12-01T15:00:00Z",
      ],
    ]),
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
