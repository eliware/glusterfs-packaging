import { expect, jest, test } from "@jest/globals";
import path from "node:path";
import findAptReleaseFiles from "../../../src/sign/apt/release-files.mjs";

test("discovers release files across distributions and architectures", async () => {
  const root = "/repositories";
  const list = jest.fn(async (directory) => {
    if (directory === root) return ["debian"];
    if (directory === path.join(root, "debian")) return ["stable"];
    if (directory === path.join(root, "debian", "stable")) return ["amd64", "arm64"];
    return [];
  });
  const has = jest.fn(async (file) => file.includes("amd64"));
  await expect(findAptReleaseFiles({ root, list, has, releaseVersion: "12.0" })).resolves.toEqual([
    path.join(root, "debian/stable/amd64/12.0/dists/stable/Release"),
  ]);
});

test("returns no files when the repository has no distributions", async () => {
  await expect(
    findAptReleaseFiles({ root: "/empty", list: async () => [], has: jest.fn() }),
  ).resolves.toEqual([]);
});

test("ignores files among directories and propagates other errors", async () => {
  const list = async (directory) => {
    if (directory === "/root") return ["notes", "debian"];
    if (directory.endsWith("notes")) throw Object.assign(new Error(), { code: "ENOTDIR" });
    if (directory.endsWith("debian")) return ["notes", "bookworm"];
    if (directory.endsWith("bookworm")) return [];
    throw new Error("denied");
  };
  await expect(findAptReleaseFiles({ root: "/root", list })).resolves.toEqual([]);
  await expect(
    findAptReleaseFiles({
      root: "/root",
      list: async (directory) => {
        if (directory === "/root") return ["debian"];
        throw new Error("denied");
      },
    }),
  ).rejects.toThrow("denied");
});

test("uses the default file check when a release version exists", async () => {
  await expect(
    findAptReleaseFiles({ root: "/empty", list: async () => ["distribution"] }),
  ).resolves.toEqual([]);
});
