import { expect, test } from "@jest/globals";
import parseProvenanceArguments from "../../src/provenance/arguments.mjs";

test("parses options, assets, trees, and tree roots", () => {
  const parsed = parseProvenanceArguments([
    "--output-dir",
    "/output",
    "--asset",
    "signature",
    "/signature.asc",
    "--tree",
    "payload",
    "/payload",
    "--tree-root",
    "/root",
  ]);
  expect(parsed.options.get("output-dir")).toBe("/output");
  expect(parsed.assets).toEqual([["signature", "/signature.asc"]]);
  expect(parsed.trees).toEqual([["payload", "/payload"]]);
  expect(parsed.treeRoots).toEqual(["/root"]);
});

test("ignores positional values and collects package writer options", () => {
  const parsed = parseProvenanceArguments(["ignored", "--package-root", "/packages", "--format"]);
  expect(parsed.options.get("package-root")).toBe("/packages");
  expect(parsed.options.get("format")).toBeUndefined();
  expect(parsed.assets).toEqual([]);
  expect(parsed.trees).toEqual([]);
  expect(parsed.treeRoots).toEqual([]);
});

test("reads arguments from the process command line by default", () => {
  const previous = process.argv;
  process.argv = ["node", "script", "--output-dir", "/default-output"];
  try {
    expect(parseProvenanceArguments().options.get("output-dir")).toBe("/default-output");
  } finally {
    process.argv = previous;
  }
});
