import { expect, test } from "@jest/globals";
import selectPreviewRecords from "../../../../src/write/catalog/lists/preview-records.mjs";

test("sorts previews, keeps the newest candidate entry, and caps retention", () => {
  const newest = { candidate: "p1", built: "2026-01-03" };
  const second = { candidate: "p2", generated: "2026-01-02" };
  const undated = { candidate: "p3" };
  const records = [newest, { candidate: "p1", built: "2026-01-01" }, second, undated];
  expect(selectPreviewRecords(records)).toEqual([undated, newest, second]);
  expect(
    selectPreviewRecords(
      Array.from({ length: 31 }, (_, index) => ({
        candidate: `${index}`,
        built: `2026-${String(31 - index).padStart(2, "0")}-01`,
      })),
    ),
  ).toHaveLength(30);
});
