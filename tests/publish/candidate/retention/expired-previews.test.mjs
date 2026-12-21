import { afterEach, expect, jest, test } from "@jest/globals";

const fs = {
  mkdir: jest.fn(),
  readFile: jest.fn(),
  readdir: jest.fn(),
  rm: jest.fn(),
};
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: removeExpiredPreviewGenerations } =
  await import("../../../../src/publish/candidate/retention/expired-previews.mjs");
const releaseTarget = (relative) => `/publish/${relative}`;

afterEach(() => {
  for (const method of Object.values(fs)) method.mockReset().mockResolvedValue([]);
  fs.readFile.mockResolvedValue(
    JSON.stringify({ mode: "preview", candidate: "epel10-rolling-2020.01.01-abcdef" }),
  );
});

test("removes expired preview targets and their generation records", async () => {
  const expired = Array.from({ length: 31 }, (_, index) => ({
    name: `epel10-rolling-2020.01.${String(index + 1).padStart(2, "0")}-abcdef`,
    isDirectory: () => index % 2 === 0,
    isSymbolicLink: () => index % 2 !== 0,
  }));
  fs.readdir.mockResolvedValueOnce(expired).mockResolvedValueOnce(["valid", "invalid"]);
  fs.readFile
    .mockResolvedValueOnce(JSON.stringify({ mode: "preview", candidate: expired[0].name }))
    .mockRejectedValueOnce(new Error("incomplete"));
  await removeExpiredPreviewGenerations({
    mode: "preview",
    publishRoot: "/publish",
    releaseTarget,
  });
  expect(fs.rm).toHaveBeenCalledWith(`/publish/.generations/valid`, {
    recursive: true,
    force: true,
  });
  expect(fs.rm).toHaveBeenCalledWith(`/publish/el10/x86_64/previews/${expired[0].name}`, {
    recursive: true,
    force: true,
  });
});

test("keeps unrelated records and skips retention outside preview mode", async () => {
  const expired = Array.from({ length: 31 }, (_, index) => ({
    name: `epel10-rolling-2020.02.${String(index + 1).padStart(2, "0")}-abcdef`,
    isDirectory: () => true,
    isSymbolicLink: () => false,
  }));
  fs.readdir.mockResolvedValueOnce(expired).mockResolvedValueOnce(["unrelated"]);
  fs.readFile.mockResolvedValue(JSON.stringify({ mode: "stable", candidate: expired[0].name }));
  await removeExpiredPreviewGenerations({
    mode: "preview",
    publishRoot: "/publish",
    releaseTarget,
  });
  expect(fs.rm).not.toHaveBeenCalledWith("/publish/.generations/unrelated", {
    recursive: true,
    force: true,
  });
  await removeExpiredPreviewGenerations({ mode: "stable", publishRoot: "/publish", releaseTarget });
  expect(fs.mkdir).toHaveBeenCalledTimes(1);
});

test("removes expired DEB previews from their own repository", async () => {
  const expired = Array.from({ length: 31 }, (_, index) => ({
    name: `debian-rolling-2020.01.${String(index + 1).padStart(2, "0")}-abcdef`,
    isDirectory: () => true,
    isSymbolicLink: () => false,
  }));
  fs.readdir.mockResolvedValueOnce(expired).mockResolvedValueOnce([]);
  await removeExpiredPreviewGenerations({
    mode: "preview",
    packageFormat: "deb",
    candidate: expired[0].name,
    publishRoot: "/publish",
    releaseTarget,
  });
  expect(fs.rm).toHaveBeenCalledWith(`/publish/debian/bookworm/amd64/previews/${expired[0].name}`, {
    recursive: true,
    force: true,
  });
  await removeExpiredPreviewGenerations({
    mode: "preview",
    packageFormat: "deb",
    candidate: "unknown",
    publishRoot: "/publish",
    releaseTarget,
  });
});
