import { test, expect } from "@jest/globals";
import method from "../../src/serialization/parse-json.mjs";
test("parses JSON values", () => {
  expect(method('{"name":"GlusterFS"}\n')).toEqual({ name: "GlusterFS" });
});

test("adds the document label to parse errors", () => {
  expect(() => method("{", "manifest")).toThrow(/^manifest: /);
});

test("uses a default label for parse errors", () => {
  expect(() => method("[")).toThrow(/^JSON document: /);
});
