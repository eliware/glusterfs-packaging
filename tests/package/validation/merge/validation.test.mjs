import { test, expect } from "@jest/globals";
import method from "../../../../src/package/validation/merge/validation.mjs";

test("exposes the package validation merging method", () => expect(typeof method).toBe("function"));
