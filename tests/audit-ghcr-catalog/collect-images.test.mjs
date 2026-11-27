import { test, expect } from "@jest/globals";
import collectCatalogImages from "../../src/audit-ghcr-catalog/collect-images.mjs";

test("collects matching GHCR references recursively", () => {
  expect(
    collectCatalogImages({
      artifacts: [
        { reference: "ghcr.io/eliware/gluster:11.2" },
        { reference: "docker.io/library/alpine:3" },
        null,
        3,
      ],
    }),
  ).toEqual(new Set(["ghcr.io/eliware/gluster:11.2"]));
});

test("adds references to a supplied set and ignores non-string values", () => {
  const output = new Set(["ghcr.io/eliware/existing:tag"]);
  const result = collectCatalogImages(
    [{ reference: "ghcr.io/eliware/gluster:stable" }, { reference: 7 }, "text"],
    output,
  );
  expect(result).toBe(output);
  expect(output).toEqual(
    new Set(["ghcr.io/eliware/existing:tag", "ghcr.io/eliware/gluster:stable"]),
  );
});
