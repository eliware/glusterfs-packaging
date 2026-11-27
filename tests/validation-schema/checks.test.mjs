import { test, expect } from "@jest/globals";
import { PACKAGE_CHECKS } from "../../src/validation-schema/checks.mjs";

test("defines package checks", () => expect(PACKAGE_CHECKS.length).toBeGreaterThan(0));
