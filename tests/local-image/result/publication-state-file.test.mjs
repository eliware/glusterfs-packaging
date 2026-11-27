import { test, expect } from "@jest/globals";
import method from "../../../src/local-image/result/publication-state-file.mjs";

test("exposes the select publication state paths method", () =>
  expect(typeof method).toBe("function"));
