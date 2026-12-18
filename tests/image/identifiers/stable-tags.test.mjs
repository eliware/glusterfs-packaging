import { test, expect } from "@jest/globals";
import method from "../../../src/image/identifiers/stable-tags.mjs";
import { default as stableImageTags } from "../../../src/image/identifiers/stable-tags.mjs";

test("exports stable tag generation through the public identifiers module", () =>
  expect(stableImageTags).toBe(method));
