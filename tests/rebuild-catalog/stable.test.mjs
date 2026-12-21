import { expect, jest, test } from "@jest/globals";
import selectCatalogStable from "../../src/rebuild-catalog/stable.mjs";
test("selects the newest stable record and requested generation", async () => {
  const readMetadata = jest.fn();
  expect(
    await selectCatalogStable({
      generation: "new",
      root: "/",
      readMetadata,
      stablePackages: [{ built: "1" }, { built: "2" }],
    }),
  ).toEqual({ activeGeneration: "new", stable: { built: "2" } });
  expect(readMetadata).not.toHaveBeenCalled();
});
