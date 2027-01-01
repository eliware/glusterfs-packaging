import { test, expect } from "@jest/globals";
import parse from "../../../../../src/conductor/run/package/local/build-arguments.mjs";
test("keeps equals signs inside argument values", () => {
  expect(parse(["A=x=y"])).toEqual({ A: "x=y" });
});
test("requires unique key and value pairs", () => {
  expect(() => parse(undefined)).toThrow("requires build arguments");
  for (const value of [null, "bad", "=empty"])
    expect(() => parse([value])).toThrow("invalid build argument");
  expect(() => parse(["A=1", "A=2"])).toThrow("duplicate build arguments");
});
