import { expect, test } from "@jest/globals";
import parseVerifyProvenanceArguments from "../../src/verify-provenance/cli.mjs";

test("resolves directory and tree-root command arguments", () => {
  expect(
    parseVerifyProvenanceArguments({
      argv: ["node", "verify.mjs", "/proof", "--tree-root", "/payload"],
    }),
  ).toEqual({ directory: "/proof", treeRoot: "/payload" });
  expect(parseVerifyProvenanceArguments({ directory: "/proof", argv: ["node"] })).toEqual({
    directory: "/proof",
    treeRoot: "/proof",
  });
  expect(
    parseVerifyProvenanceArguments({ directory: "/proof", argv: ["node"], treeRoot: "/override" }),
  ).toEqual({ directory: "/proof", treeRoot: "/override" });
  const originalArgv = process.argv;
  process.argv = ["node", "verify.mjs", "/cli-proof"];
  try {
    expect(parseVerifyProvenanceArguments()).toEqual({
      directory: "/cli-proof",
      treeRoot: "/cli-proof",
    });
  } finally {
    process.argv = originalArgv;
  }
});

test("requires a provenance directory", () => {
  expect(() => parseVerifyProvenanceArguments({ argv: ["node", "verify.mjs"] })).toThrow(
    "usage: verify-provenance.mjs PROVENANCE_DIR",
  );
});
