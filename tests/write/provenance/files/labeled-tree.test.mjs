import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import collectLabeledTreeFiles from "../../../../src/write/provenance/files/labeled-tree.mjs";

const file = (name) => ({ name, isDirectory: () => false, isFile: () => true });
const directory = (name) => ({ name, isDirectory: () => true, isFile: () => false });

test("walks nested files and prefixes their labels", async () => {
  const readDir = jest.fn(async (current) =>
    current === "/tree"
      ? [directory("nested"), file("top.txt")]
      : current === path.join("/tree", "nested")
        ? [file("deep.txt")]
        : [],
  );
  await expect(
    collectLabeledTreeFiles({ directory: "/tree", prefix: "payload", readDir }),
  ).resolves.toEqual([
    { label: "payload/nested/deep.txt", file: path.join("/tree", "nested", "deep.txt") },
    { label: "payload/top.txt", file: path.join("/tree", "top.txt") },
  ]);
});

test("rejects unsupported filesystem entries", async () => {
  await expect(
    collectLabeledTreeFiles({
      directory: "/tree",
      prefix: "payload",
      readDir: async () => [{ name: "socket", isDirectory: () => false, isFile: () => false }],
    }),
  ).rejects.toThrow("provenance tree contains unsupported entry");
});
