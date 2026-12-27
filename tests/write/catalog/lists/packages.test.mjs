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

test("keeps package suites and package versions as separate records", () => {
  const bookworm = {
    channel: "stable",
    package: { format: "deb", distribution: "debian", suite: "bookworm", version: "11.2-1" },
    version: "11.2",
    built: "2026-01-02",
  };
  const trixie = {
    ...bookworm,
    package: { ...bookworm.package, suite: "trixie" },
  };
  expect(
    mergePackageRecords({ stableRecords: [bookworm, trixie], previewRecords: [] }),
  ).toHaveLength(2);
});

test("keeps package candidate identities separate", () => {
  const first = {
    channel: "preview",
    candidate: "debian-rolling-11.2-a",
    package: { format: "deb", distribution: "debian", suite: "bookworm", version: "11.2-1" },
    version: "11.2",
    built: "2026-12-27T10:00:00Z",
  };
  const second = { ...first, candidate: "debian-rolling-11.2-b" };
  expect(mergePackageRecords({ stableRecords: [], previewRecords: [first, second] })).toHaveLength(
    2,
  );
});
