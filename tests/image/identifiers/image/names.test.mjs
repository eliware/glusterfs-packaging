import { test, expect } from "@jest/globals";
import method from "../../../../src/image/identifiers/image/names.mjs";
import { imageNames } from "../../../../src/image/identifiers.mjs";

test("exports image naming through the public identifiers module", () =>
  expect(imageNames).toBe(method));
