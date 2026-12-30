import { expect, test } from "@jest/globals";
import selectPreviews from "../../../src/rebuild-catalog/packages/previews.mjs";
test("limits previews after selecting the newest package per candidate", () => {
  const records = Array.from({ length: 31 }, (_, i) => ({
    candidate: String(i),
    generated: String(100 + i),
    package: { format: "rpm" },
  }));
  const latest = { ...records[30], built: "200" };
  expect(selectPreviews([...records, latest, { built: "300" }])).toEqual([
    latest,
    ...records.slice(1, 30).reverse(),
  ]);
});
