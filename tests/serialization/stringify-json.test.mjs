import { test, expect } from "@jest/globals";
import method from "../../src/serialization/stringify-json.mjs";
test("exposes the JSON serializer method", () => expect(typeof method).toBe("function"));
