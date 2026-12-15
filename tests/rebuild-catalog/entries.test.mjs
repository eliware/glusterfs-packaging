import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import catalogEntries from "../../src/rebuild-catalog/entries.mjs";

const directory = (name) => ({ name, isDirectory: () => true });
const file = (name) => ({ name, isDirectory: () => false });
const collect = async (root, list) => {
  const entries = [];
  for await (const entry of catalogEntries(root, list)) entries.push(entry);
  return entries;
};

test("visits nested entries in directory order", async () => {
  const list = jest.fn(async (current) =>
    current === "root" ? [directory("nested"), file("top")] : [file("child")],
  );
  const entries = await collect("root", list);
  expect(entries.map(({ file: name }) => name)).toEqual([
    path.join("root", "nested", "child"),
    path.join("root", "top"),
  ]);
  expect(list).toHaveBeenCalledWith("root", { withFileTypes: true });
});

test("ignores missing directories and propagates other errors", async () => {
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  await expect(
    collect("root", async () => {
      throw missing;
    }),
  ).resolves.toEqual([]);
  await expect(
    collect("root", async () => {
      throw new Error("denied");
    }),
  ).rejects.toThrow("denied");
});
