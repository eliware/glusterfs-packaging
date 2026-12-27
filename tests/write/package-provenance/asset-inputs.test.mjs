import { test, expect } from "@jest/globals";
import validatePackageProvenanceAssets from "../../../src/write/package-provenance/asset-inputs.mjs";

test("accepts valid labeled asset paths", () => {
  const assets = [["signature", "/source/file.sig"]];
  expect(validatePackageProvenanceAssets(assets)).toBe(assets);
});

test.each([undefined, null, "asset", [["", "/file"]], [["label", ""]], [["label"]]])(
  "rejects invalid asset input %p",
  (assets) => {
    expect(() => validatePackageProvenanceAssets(assets)).toThrow("--asset requires LABEL FILE");
  },
);
