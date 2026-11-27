import { test, expect, jest } from "@jest/globals";
import path from "node:path";

const entries = [
  { name: "Packages", isDirectory: () => true },
  { name: "README", isDirectory: () => false },
];
const fs = { readdir: jest.fn(async () => entries) };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: files } = await import("../../src/lib/files.mjs");

test("returns every entry when no predicate is provided", async () => {
  await expect(files("/repo")).resolves.toEqual([
    path.join("/repo", "Packages"),
    path.join("/repo", "README"),
  ]);
  expect(fs.readdir).toHaveBeenCalledWith("/repo", { withFileTypes: true });
});

test("filters directory entries before mapping paths", async () => {
  await expect(files("/repo", (entry) => entry.isDirectory())).resolves.toEqual([
    path.join("/repo", "Packages"),
  ]);
});
