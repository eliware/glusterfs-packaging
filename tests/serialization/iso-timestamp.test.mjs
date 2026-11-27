import { test, expect } from "@jest/globals";
import method from "../../src/serialization/iso-timestamp.mjs";
test("exposes the ISO timestamp method", () => expect(typeof method).toBe("function"));
