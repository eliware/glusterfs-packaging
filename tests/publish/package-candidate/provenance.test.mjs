import path from "node:path";
import { expect, test } from "@jest/globals";
import packageProvenanceArgs from "../../../src/publish/package-candidate/provenance.mjs";

test("includes only available provenance assets", async () => {
  const [command, args] = await packageProvenanceArgs({
    root: "/repo",
    candidateRoot: "/candidate",
    packageRoot: "/packages",
    packageFormat: "rpm",
    result: { build_log: "/log" },
    has: async (file) => file === "/log" || file.endsWith("validation.json"),
  });
  expect(command).toBe("node");
  expect(args).toEqual([
    path.join("/repo", "bin/write-package-provenance.mjs"),
    "--output-dir",
    "/candidate",
    "--package-root",
    "/packages",
    "--record-json",
    path.join("/candidate", ".provenance-record.json"),
    "--format",
    "rpm",
    "--asset",
    "build-log",
    "/log",
    "--asset",
    "package-validation",
    path.join("/candidate", "validation.json"),
  ]);
});
