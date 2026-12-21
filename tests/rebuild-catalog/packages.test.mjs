import { expect, test } from "@jest/globals";
import selectCatalogPackages from "../../src/rebuild-catalog/packages.mjs";

test("returns empty package selections without records", () => {
  expect(selectCatalogPackages([], [])).toEqual({ packages: [], stablePackages: [], previews: [] });
});
