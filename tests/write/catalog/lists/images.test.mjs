import { expect, test } from "@jest/globals";
import mergeImageRecords from "../../../../src/write/catalog/lists/images.mjs";

test("merges valid image records by digest and orders them by build time", () => {
  const old = { built: "2026-01-01", image: { repository: "repo", digest: "sha256:old" } };
  const current = { built: "2026-01-03", image: { repository: "repo", digest: "sha256:old" } };
  const preview = { built: "2026-01-02", image: { repository: "repo", digest: "sha256:new" } };
  const generated = {
    generated: "2026-01-04",
    image: { repository: "repo", digest: "sha256:generated" },
  };
  const invalid = { built: "2026-01-04", image: { repository: "repo" } };
  expect(
    mergeImageRecords({
      previousImages: [old],
      stableRecords: [current, invalid, generated],
      previewRecords: [preview],
    }),
  ).toEqual([generated, current, preview]);
});

test("returns no image records when inputs are empty", () => {
  expect(mergeImageRecords({ stableRecords: [], previewRecords: [] })).toEqual([]);
});
