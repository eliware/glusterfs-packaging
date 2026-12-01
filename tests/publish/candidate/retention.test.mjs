import { afterEach, expect, jest, test } from "@jest/globals";

const fs = {
  mkdir: jest.fn(async () => {}),
  readFile: jest.fn(async () =>
    JSON.stringify({ mode: "preview", candidate: "epel10-rolling-2020.01.01-abcdef" }),
  ),
  readdir: jest.fn(async () => []),
  rm: jest.fn(async () => {}),
};
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: createCandidateRetention } =
  await import("../../../src/publish/candidate/retention.mjs");

const create = (overrides = {}) =>
  createCandidateRetention({
    candidate: "epel10-rolling-2020.01.01-abcdef",
    mode: "preview",
    packageFormat: "deb",
    publishRoot: "/publish",
    releaseTarget: (relative) => `/publish/${relative}`,
    ...overrides,
  });

afterEach(() => {
  for (const method of Object.values(fs)) method.mockReset().mockResolvedValue(undefined);
  fs.readFile.mockResolvedValue(
    JSON.stringify({ mode: "preview", candidate: "epel10-rolling-2020.01.01-abcdef" }),
  );
  fs.readdir.mockResolvedValue([]);
});

test("removes only a misplaced DEB preview with allowed contents", async () => {
  const retention = create();
  fs.readdir.mockResolvedValueOnce(["metadata.json"]);
  await retention.removeMisplacedDebPreview();
  expect(fs.rm).toHaveBeenCalledWith(
    "/publish/el10/x86_64/previews/epel10-rolling-2020.01.01-abcdef",
    { recursive: true, force: true },
  );
});

test("skips stable and RPM previews, empty preview folders, and missing paths", async () => {
  await create({ mode: "stable" }).removeMisplacedDebPreview();
  await create({ packageFormat: "rpm" }).removeMisplacedDebPreview();
  fs.readdir.mockResolvedValueOnce([]);
  await create().removeMisplacedDebPreview();
  const missing = Object.assign(new Error("missing"), { code: "ENOENT" });
  fs.readdir.mockRejectedValueOnce(missing);
  await create().removeMisplacedDebPreview();
  expect(fs.rm).not.toHaveBeenCalled();
});

test("rejects unexpected misplaced preview files and other read errors", async () => {
  fs.readdir.mockResolvedValueOnce(["unexpected.rpm"]);
  await expect(create().removeMisplacedDebPreview()).rejects.toThrow("unexpected files");
  fs.readdir.mockRejectedValueOnce(Object.assign(new Error("denied"), { code: "EACCES" }));
  await expect(create().removeMisplacedDebPreview()).rejects.toThrow("denied");
});

test("prunes expired preview targets and matching generation records", async () => {
  const expired = Array.from({ length: 31 }, (_, index) => ({
    name: `epel10-rolling-2020.01.${String(index + 1).padStart(2, "0")}-abcdef`,
    isDirectory: () => index % 2 === 0,
    isSymbolicLink: () => index % 2 !== 0,
  }));
  fs.readdir.mockResolvedValueOnce(expired).mockResolvedValueOnce(["valid", "invalid"]);
  fs.readFile
    .mockResolvedValueOnce(JSON.stringify({ mode: "preview", candidate: expired[0].name }))
    .mockRejectedValueOnce(new Error("incomplete"));
  await create().removeExpiredPreviewGenerations();
  expect(fs.rm).toHaveBeenCalledWith(`/publish/.generations/valid`, {
    recursive: true,
    force: true,
  });
  expect(fs.rm).toHaveBeenCalledWith(`/publish/el10/x86_64/previews/${expired[0].name}`, {
    recursive: true,
    force: true,
  });
});

test("keeps unrelated generations and skips non-preview retention", async () => {
  const expired = Array.from({ length: 31 }, (_, index) => ({
    name: `epel10-rolling-2020.02.${String(index + 1).padStart(2, "0")}-abcdef`,
    isDirectory: () => true,
    isSymbolicLink: () => false,
  }));
  fs.readdir.mockResolvedValueOnce(expired).mockResolvedValueOnce(["unrelated"]);
  fs.readFile.mockResolvedValue(JSON.stringify({ mode: "stable", candidate: expired[0].name }));
  await create().removeExpiredPreviewGenerations();
  expect(fs.rm).not.toHaveBeenCalledWith("/publish/.generations/unrelated", {
    recursive: true,
    force: true,
  });
  await create({ mode: "stable" }).removeExpiredPreviewGenerations();
  expect(fs.mkdir).toHaveBeenCalledTimes(1);
});
