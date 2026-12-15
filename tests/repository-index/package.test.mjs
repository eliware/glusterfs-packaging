import { expect, test } from "@jest/globals";
import packageMetadata from "../../src/repository-index/package.mjs";

test("identifies package files", () => {
  expect(packageMetadata("a.rpm")).toEqual({ format: "rpm", filename: "a.rpm" });
  expect(packageMetadata("a.deb")).toEqual({ format: "deb", filename: "a.deb" });
  expect(packageMetadata("notes")).toBeUndefined();
});
