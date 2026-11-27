import { test, expect } from "@jest/globals";
import parseCatalogArguments from "../../../src/write/catalog/arguments.mjs";

test("parses named options and required values", () => {
  const parsed = parseCatalogArguments(["node", "catalog", "--candidate", "c1"]);
  expect(parsed.required("candidate")).toBe("c1");
});

test.each([["value"], ["--candidate", "--output"], ["--candidate", "x", "--candidate", "y"]])(
  "rejects invalid argument sequence %j",
  (...args) => expect(() => parseCatalogArguments(["node", "catalog", ...args])).toThrow(),
);

test("reports missing required values", () => {
  expect(() => parseCatalogArguments(["node", "catalog"]).required("output")).toThrow(
    "missing --output",
  );
});
