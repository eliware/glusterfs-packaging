import { expect, test } from "@jest/globals";
import path from "node:path";
import resolveProvenancePath from "../../src/verify-provenance/path-policy.mjs";

test("resolves payload and asset paths against their owning roots", () => {
  expect(
    resolveProvenancePath("package.rpm", { directory: "/proof", treeRoot: "/payload" }),
  ).toEqual({
    relativePath: "package.rpm",
    filePath: path.resolve("/payload", "package.rpm"),
  });
  expect(
    resolveProvenancePath("assets/build.log", { directory: "/proof", treeRoot: "/payload" }),
  ).toEqual({
    relativePath: "assets/build.log",
    filePath: path.resolve("/proof", "assets/build.log"),
  });
});

test.each([
  "",
  ".",
  "../outside",
  "folder/../../outside",
  "folder/../payload.rpm",
  "folder/./payload.rpm",
  "folder\\file",
  "/absolute/file",
])("rejects invalid relative paths: %s", (value) => {
  expect(() => resolveProvenancePath(value, { directory: "/proof", treeRoot: "/payload" })).toThrow(
    "invalid provenance path",
  );
});
