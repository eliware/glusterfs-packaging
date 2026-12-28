import { expect, test } from "@jest/globals";
import readCatalogImages from "../../../src/audit-ghcr-catalog/inputs/catalog.mjs";

test("reads and collects GHCR references from a catalog", async () => {
  await expect(
    readCatalogImages({
      catalogFile: "/catalog.json",
      readFileImpl: async () =>
        JSON.stringify({
          images: [
            { reference: "ghcr.io/eliware/gluster:stable" },
            { reference: "docker.io/eliware/gluster" },
          ],
        }),
    }),
  ).resolves.toEqual(new Set(["ghcr.io/eliware/gluster:stable"]));
});
