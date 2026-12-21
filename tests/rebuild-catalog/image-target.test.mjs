import { expect, test } from "@jest/globals";
import imageTarget from "../../src/rebuild-catalog/image-target.mjs";

test("distinguishes source commits and versions and rejects incomplete targets", () => {
  const target = {
    candidate: "candidate",
    distribution: "rocky",
    version: "11",
    source: { commit: "abc" },
  };
  expect(imageTarget(target)).not.toBe(imageTarget({ ...target, source: { commit: "def" } }));
  expect(imageTarget(target)).not.toBe(imageTarget({ ...target, version: "12" }));
  expect(imageTarget({ ...target, source: {} })).toBeNull();
  expect(imageTarget({ ...target, source: { commit: "unknown" } })).toBeNull();
  expect(imageTarget({ ...target, version: "" })).toBeNull();
});
