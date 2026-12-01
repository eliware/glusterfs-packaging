import { test, expect } from "@jest/globals";
import method from "../../../src/image/identifiers/rolling-tags.mjs";
import { rollingImageTags } from "../../../src/image/identifiers.mjs";

test("exports rolling tag generation through the public identifiers module", () =>
  expect(rollingImageTags).toBe(method));
