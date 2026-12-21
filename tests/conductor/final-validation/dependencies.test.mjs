import { expect, test } from "@jest/globals";
import createValidationDependencies from "../../../src/conductor/final-validation/dependencies.mjs";

test("allows validation services to override defaults", () => {
  const replacement = () => {};
  expect(createValidationDependencies({ exists: replacement }).exists).toBe(replacement);
});
