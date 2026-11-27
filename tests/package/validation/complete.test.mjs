import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/complete.mjs";

test("exposes the package smoke completion method", () => expect(typeof method).toBe("function"));
