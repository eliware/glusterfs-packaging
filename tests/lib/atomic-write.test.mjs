import { test, expect } from "@jest/globals";
import method from "../../src/lib/atomic-write.mjs";
test("exposes the atomicWrite method", () => expect(typeof method).toBe("function"));
