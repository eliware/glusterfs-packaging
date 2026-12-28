import { expect, test } from "@jest/globals";
import selectStableRecord from "../../../../src/write/catalog/lists/stable-record.mjs";

test("selects the newest stable record by build or generated date", () => {
  const newest = { generated: "2026-01-03" };
  expect(selectStableRecord([{ built: "2026-01-01" }, newest])).toBe(newest);
  const undated = { candidate: "undated" };
  expect(selectStableRecord([{ built: "2026-01-01" }, undated])).toBe(undated);
  const dated = { built: "2026-01-01" };
  expect(selectStableRecord([undated, dated])).not.toBeNull();
  expect(selectStableRecord([])).toBeNull();
});
