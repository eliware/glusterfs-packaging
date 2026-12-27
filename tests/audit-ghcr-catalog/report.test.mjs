import { expect, test } from "@jest/globals";
import formatGhcrCatalogAuditReport from "../../src/audit-ghcr-catalog/report.mjs";

test("formats the audit summary and sorts orphan image rows", () => {
  expect(
    formatGhcrCatalogAuditReport({
      catalogImages: new Set(["one", "two"]),
      ghcrImages: [{}, {}, {}],
      orphans: [
        { reference: "ghcr.io/eliware/z:latest", createdAt: "2026-02-01", digest: "sha256:z" },
        { reference: "ghcr.io/eliware/a:stable", createdAt: "2026-01-01", digest: "sha256:a" },
      ],
    }),
  ).toBe(
    [
      "Catalog images: 2",
      "GHCR tagged images checked: 3",
      "Orphans: 2",
      "ghcr.io/eliware/a:stable\t2026-01-01\tsha256:a",
      "ghcr.io/eliware/z:latest\t2026-02-01\tsha256:z",
    ].join("\n"),
  );
});

test("reports no orphan images", () => {
  expect(
    formatGhcrCatalogAuditReport({ catalogImages: new Set(), ghcrImages: [], orphans: [] }),
  ).toBe("Catalog images: 0\nGHCR tagged images checked: 0\nOrphans: none");
});
