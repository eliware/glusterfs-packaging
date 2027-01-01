import { test, expect } from "@jest/globals";
import { PACKAGE_CHECKS } from "../../src/validation-schema/checks.mjs";

test("defines package checks", () =>
  expect(PACKAGE_CHECKS).toEqual(["package_identity", "package_headers"]));
