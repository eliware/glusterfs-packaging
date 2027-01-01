import { test, expect } from "@jest/globals";
import stringifyJson from "../../src/serialization/stringify-json.mjs";

test("indents metadata and ends the document with a newline", () => {
  expect(stringifyJson({ pid: 123 })).toBe('{\n  "pid": 123\n}\n');
});
