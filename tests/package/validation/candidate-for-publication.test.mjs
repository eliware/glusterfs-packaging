import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/candidate-for-publication.mjs";

test("exposes the package candidate selection method", () =>
  expect(typeof method).toBe("function"));
