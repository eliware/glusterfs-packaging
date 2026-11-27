import { test, expect } from "@jest/globals";
import validateImageLabels from "../../../src/image/labels/validate.mjs";
test("exposes the image label validation method", () =>
  expect(typeof validateImageLabels).toBe("function"));
