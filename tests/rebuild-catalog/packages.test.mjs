import { expect, test } from "@jest/globals";
import selectCatalogPackages from "../../src/rebuild-catalog/packages.mjs";

test("returns empty package selections without records", () => {
  expect(selectCatalogPackages([], [])).toEqual({ packages: [], stablePackages: [], previews: [] });
});

test("selects the newest package record independent of input order", () => {
  const packageRecord = (built, commit) => ({
    channel: "stable",
    version: "11.2",
    built,
    source: { commit },
    package: { format: "rpm", distribution: "epel10" },
  });
  const oldRecord = packageRecord("2026-12-01T10:00:00Z", "old");
  const newRecord = packageRecord("2026-12-02T10:00:00Z", "new");
  expect(selectCatalogPackages([oldRecord, newRecord], []).packages[0]).toBe(newRecord);
  expect(selectCatalogPackages([newRecord, oldRecord], []).packages[0]).toBe(newRecord);
});

test("selects stable and preview records with generated times and incomplete optional fields", () => {
  const stable = {
    channel: "stable",
    version: "11.2",
    generated: "2026-12-02T10:00:00Z",
    package: { format: "rpm", distribution: "epel10" },
  };
  const previewOld = {
    channel: "preview",
    candidate: "preview-1",
    generated: "2026-12-01T10:00:00Z",
    package: { format: "deb" },
  };
  const previewNew = {
    ...previewOld,
    generated: "2026-12-03T10:00:00Z",
    package: { format: "deb", distribution: "debian" },
  };
  const result = selectCatalogPackages(
    [stable, { channel: "stable", version: "ignored" }],
    [previewOld, previewNew],
  );
  expect(result.stablePackages).toEqual([stable]);
  expect(result.previews).toEqual([previewNew]);
  expect(result.packages).toContain(previewNew);
});

test("breaks equal timestamps in a stable order", () => {
  const first = {
    channel: "stable",
    version: "11.2",
    built: "2026-12-01T10:00:00Z",
    marker: "a",
    package: { format: "rpm", distribution: "epel10" },
  };
  const second = { ...first, marker: "b" };
  expect(selectCatalogPackages([first, second], []).packages[0]).toEqual(
    selectCatalogPackages([second, first], []).packages[0],
  );
});

test("keeps package catalog records with distinct suite and package versions", () => {
  const bookworm = {
    channel: "preview",
    version: "11.2",
    candidate: "debian-rolling-11.2-a",
    built: "2026-12-27T10:00:00Z",
    package: { format: "deb", distribution: "debian", suite: "bookworm", version: "11.2-1" },
  };
  const trixie = {
    ...bookworm,
    candidate: "debian-rolling-11.2-b",
    package: { ...bookworm.package, suite: "trixie", version: "11.2-2" },
  };
  expect(selectCatalogPackages([], [bookworm, trixie]).packages).toHaveLength(2);
});
