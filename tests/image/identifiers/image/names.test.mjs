import { test, expect } from "@jest/globals";
import { default as imageNames } from "../../../../src/image/identifiers/image/names.mjs";

test("formats image names from an exact tag and rolling alias", () => {
  expect(imageNames({ exact: "x", aliases: ["rolling"] })).toEqual([
    "ghcr.io/eliware/centos10-gluster:x",
    "ghcr.io/eliware/centos10-gluster:rolling",
  ]);
});
