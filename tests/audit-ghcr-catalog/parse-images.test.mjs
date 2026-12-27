import { test, expect } from "@jest/globals";
import parseGhcrImages from "../../src/audit-ghcr-catalog/parse-images.mjs";

test("parses tagged versions and ignores blank lines", () => {
  expect(
    parseGhcrImages(
      "stable\tsha256:abc\tdate\n\nlatest\tsha256:def\tdate2\n",
      "gluster",
      "eliware",
    ),
  ).toEqual([
    {
      package: "gluster",
      tag: "stable",
      digest: "sha256:abc",
      createdAt: "date",
      reference: "ghcr.io/eliware/gluster:stable",
    },
    {
      package: "gluster",
      tag: "latest",
      digest: "sha256:def",
      createdAt: "date2",
      reference: "ghcr.io/eliware/gluster:latest",
    },
  ]);
});

test("returns no images for empty output", () => {
  expect(parseGhcrImages("", "gluster", "eliware")).toEqual([]);
});
