import { test, expect } from "@jest/globals";
import method from "../../../src/image/identifiers/stable-tags.mjs";
import { stableImageTags } from "../../../src/image/identifiers.mjs";

test("exports stable tag generation through the public identifiers module", () =>
  expect(stableImageTags).toBe(method));
