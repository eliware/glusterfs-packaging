import { expect, test } from "@jest/globals";
import verifyFile from "../../src/verify-provenance/files.mjs";
test("rejects a real path outside the tree before reading its bytes", async () => {
  await expect(
    verifyFile({
      file: { path: "a" },
      directory: "/fixture",
      treeRoot: "/fixture",
      realpath: async (value) => (value === "/fixture" ? value : "/other/a"),
    }),
  ).rejects.toThrow("escapes its root");
});
