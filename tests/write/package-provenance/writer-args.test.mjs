import { expect, test } from "@jest/globals";
import path from "node:path";
import createPackageProvenanceWriterArgs from "../../../src/write/package-provenance/writer-args.mjs";

test("builds writer arguments for supplied and staged assets", () => {
  expect(
    createPackageProvenanceWriterArgs({
      root: "/repo",
      outputDir: "/output",
      recordPath: "/stage/record.json",
      payload: "/stage/payload",
      stagedAssets: "/stage/assets",
      assets: [["signature", "/provided/signature.asc"]],
      stagedAssetNames: ["signature.asc", "old.log"],
    }),
  ).toEqual([
    path.join("/repo", "bin/write-provenance.mjs"),
    "--output-dir",
    "/output",
    "--record-json",
    "/stage/record.json",
    "--tree-root",
    "/stage/payload",
    "--asset",
    "signature",
    path.join("/stage/assets", "signature.asc"),
    "--asset",
    "old.log",
    path.join("/stage/assets", "old.log"),
  ]);
});

test("builds writer arguments without assets", () => {
  expect(
    createPackageProvenanceWriterArgs({
      root: "/repo",
      outputDir: "/output",
      recordPath: "/record.json",
      payload: "/payload",
      stagedAssets: "/assets",
      assets: [],
      stagedAssetNames: [],
    }),
  ).toEqual([
    path.join("/repo", "bin/write-provenance.mjs"),
    "--output-dir",
    "/output",
    "--record-json",
    "/record.json",
    "--tree-root",
    "/payload",
  ]);
});
