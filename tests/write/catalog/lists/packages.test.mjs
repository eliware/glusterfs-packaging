import { expect, test } from "@jest/globals";
import mergePackageRecords from "../../../../src/write/catalog/lists/packages.mjs";

test("merges package records by identity and keeps the newest record", () => {
  const old = {
    channel: "stable",
    package: { format: "deb", distribution: "debian" },
    version: "1",
    built: "2026-01-01",
  };
  const current = { ...old, built: "2026-01-02" };
  const preview = {
    channel: "preview",
    package: { format: "rpm", distribution: "centos" },
    version: "2",
    generated: "2026-01-03",
  };
  const noDate = { channel: "stable", package: {}, version: "3" };
  expect(
    mergePackageRecords({
      previousPackages: [old],
      stableRecords: [current, noDate],
      previewRecords: [preview],
    }),
  ).toEqual([noDate, preview, current]);
});

test("returns no package records when all inputs omit package data", () => {
  expect(mergePackageRecords({ stableRecords: [{}], previewRecords: [{}] })).toEqual([]);
});
