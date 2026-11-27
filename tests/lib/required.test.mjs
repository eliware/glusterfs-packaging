import { test, expect } from "@jest/globals";
import method from "../../src/lib/required.mjs";
test("exposes the required method", () => expect(typeof method).toBe("function"));
