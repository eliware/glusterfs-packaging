import { expect, test } from "@jest/globals";
import uniqueNewest from "../../../src/rebuild-catalog/packages/newest.mjs";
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
  expect(uniqueNewest([oldRecord, newRecord], (record) => record.version)[0]).toBe(newRecord);
  expect(uniqueNewest([newRecord, oldRecord], (record) => record.version)[0]).toBe(newRecord);
});
