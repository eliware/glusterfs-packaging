import { test, expect } from "@jest/globals";
import { default as stableImageTags } from "../../../src/image/identifiers/stable-tags.mjs";

test("stable tags include the Gluster version and CentOS base identity", () => {
  const tags = stableImageTags("11.2", "sha256:b7f85bb8be4c");
  expect(tags.exact).toBe("11.2-cs10-b7f85bb8");
  expect(tags.aliases).toEqual(["11.2", "latest"]);
});
