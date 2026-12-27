import { expect, test } from "@jest/globals";
import selectCatalogRecords from "../../../../src/write/catalog/lists/select.mjs";

test("selects the newest stable record and recent unique preview candidates", () => {
  const oldStable = { built: "2026-01-01" };
  const currentStable = { generated: "2026-01-03" };
  const firstPreview = { candidate: "p1", built: "2026-01-02" };
  const duplicatePreview = { candidate: "p1", built: "2026-01-01" };
  const secondPreview = { candidate: "p2", built: "2026-01-03" };
  const previewWithoutDate = { candidate: "p3" };
  expect(
    selectCatalogRecords({
      stableRecords: [oldStable, currentStable],
      previewRecords: [firstPreview, duplicatePreview, secondPreview, previewWithoutDate],
    }),
  ).toEqual({ stable: currentStable, previews: [previewWithoutDate, secondPreview, firstPreview] });
});

test("returns empty stable and preview selections", () => {
  expect(selectCatalogRecords({ stableRecords: [], previewRecords: [] })).toEqual({
    stable: null,
    previews: [],
  });
});

test("sorts records with missing dates", () => {
  const dated = { candidate: "dated", built: "2026-01-01" };
  const missingDate = { candidate: "missing" };
  expect(
    selectCatalogRecords({ stableRecords: [], previewRecords: [dated, missingDate] }).previews,
  ).toEqual([missingDate, dated]);
  expect(
    selectCatalogRecords({ stableRecords: [], previewRecords: [missingDate, dated] }).previews,
  ).toEqual([missingDate, dated]);
});
