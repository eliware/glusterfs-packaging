import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/passed.mjs";

test("exposes the package smoke result check method", () => expect(typeof method).toBe("function"));
