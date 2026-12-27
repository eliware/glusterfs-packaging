import { expect, test } from "@jest/globals";
import parseRebuildCatalogArguments from "../../src/rebuild-catalog/arguments.mjs";

test("parses catalog rebuild arguments and defaults generation", () => {
  expect(
    parseRebuildCatalogArguments(["--publish-root", "/published", "--output", "/catalog.json"]),
  ).toEqual({ publishRoot: "/published", output: "/catalog.json", generation: null });
});

test("parses an explicit generation and ignores positional values", () => {
  expect(
    parseRebuildCatalogArguments([
      "ignored",
      "--publish-root",
      "/published",
      "--output",
      "/catalog.json",
      "--generation",
      "blue",
    ]),
  ).toEqual({ publishRoot: "/published", output: "/catalog.json", generation: "blue" });
});

test("reads arguments from the process command line by default", () => {
  const previous = process.argv;
  process.argv = ["node", "script", "--output", "/default-catalog.json"];
  try {
    expect(parseRebuildCatalogArguments().output).toBe("/default-catalog.json");
  } finally {
    process.argv = previous;
  }
});
