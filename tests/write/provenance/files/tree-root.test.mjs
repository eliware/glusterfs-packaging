import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import collectTreeRootFiles from "../../../../src/write/provenance/files/tree-root.mjs";

const file = (name) => ({ name, isDirectory: () => false, isFile: () => true });
const directory = (name) => ({ name, isDirectory: () => true, isFile: () => false });

test("walks nested files and preserves paths from the tree root", async () => {
  const readDir = jest.fn(async (current) =>
    current === "/root"
      ? [directory("nested"), file("top.txt")]
      : current === path.join("/root", "nested")
        ? [file("deep.txt")]
        : [],
  );
  await expect(collectTreeRootFiles({ directory: "/root", readDir })).resolves.toEqual([
    {
      label: "nested/deep.txt",
      publicPath: "nested/deep.txt",
      file: path.join("/root", "nested", "deep.txt"),
    },
    { label: "top.txt", publicPath: "top.txt", file: path.join("/root", "top.txt") },
  ]);
});

test("rejects unsupported filesystem entries", async () => {
  await expect(
    collectTreeRootFiles({
      directory: "/root",
      readDir: async () => [{ name: "socket", isDirectory: () => false, isFile: () => false }],
    }),
  ).rejects.toThrow("provenance tree contains unsupported entry");
});
