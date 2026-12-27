import { test, expect } from "@jest/globals";
import findOrphanImages from "../../src/audit-ghcr-catalog/orphans.mjs";

test("returns registry images with no catalog reference", () => {
  const ghcrImages = [
    { reference: "ghcr.io/eliware/gluster:stable" },
    { reference: "ghcr.io/eliware/extras:latest" },
  ];
  expect(findOrphanImages(ghcrImages, new Set(["ghcr.io/eliware/gluster:stable"]))).toEqual([
    { reference: "ghcr.io/eliware/extras:latest" },
  ]);
});
