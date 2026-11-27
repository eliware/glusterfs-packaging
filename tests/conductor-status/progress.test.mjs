import { test, expect } from "@jest/globals";
import method from "../../src/conductor-status/progress.mjs";

test("exposes the format status progress method", () => expect(typeof method).toBe("function"));
