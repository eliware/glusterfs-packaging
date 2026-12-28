import { expect, test } from "@jest/globals";
import selectCatalogRecords from "../../../../src/write/catalog/lists/select.mjs";

test("combines stable and preview selections", () => {
  const stable = { built: "2026-01-03" };
  const preview = { candidate: "p1", built: "2026-01-02" };
  expect(
    selectCatalogRecords({
      stableRecords: [{ built: "2026-01-01" }, stable],
      previewRecords: [preview],
    }),
  ).toEqual({ stable, previews: [preview] });
});
