import { test, expect } from "@jest/globals";
import method from "../../../../src/image/identifiers/image/reference.mjs";
import { default as imageReference } from "../../../../src/image/identifiers/image/reference.mjs";

test("exports image reference formatting through the public identifiers module", () =>
  expect(imageReference).toBe(method));
