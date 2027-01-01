import { test, expect } from "@jest/globals";
import check from "../../../src/conductor/finalize-publication/manifest-checks.mjs";
const validate = (
  manifest = {},
  index = { directories: { root: { entries: [{ type: "file", href: "a" }] } } },
) => {
  const indexText = JSON.stringify(index);
  return check({
    generation: "1",
    catalogText: "catalog",
    indexText,
    digest: (value) => value,
    manifestText: JSON.stringify({
      generation: "1",
      catalog_sha256: "catalog",
      repository_index_sha256: indexText,
      artifacts: [{ path: "a" }],
      ...manifest,
    }),
  });
};
test("indexes one record for each file", () => {
  expect(validate().records.get("a")).toEqual({ path: "a" });
  for (const index of [{}, { directories: { root: {} } }])
    expect(validate({ artifacts: [] }, index).indexedFiles).toEqual([]);
});
test("rejects inconsistent generation, hashes and coverage", () => {
  for (const manifest of [
    { generation: "2" },
    { catalog_sha256: "wrong" },
    { repository_index_sha256: "wrong" },
    { artifacts: null },
    { artifacts: [] },
    { artifacts: [{ path: "a" }, { path: "a" }] },
  ])
    expect(() => validate(manifest)).toThrow("release manifest");
  expect(() => validate({}, { directories: { root: { entries: [{ type: "other" }] } } })).toThrow(
    "unsupported entry",
  );
});
