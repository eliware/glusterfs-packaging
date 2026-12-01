import { afterEach, expect, jest, test } from "@jest/globals";

const fs = { readdir: jest.fn(), rm: jest.fn() };
jest.unstable_mockModule("node:fs/promises", () => fs);
const { default: removeMisplacedDebPreview } =
  await import("../../../../src/publish/candidate/retention/misplaced-deb.mjs");
const options = {
  candidate: "epel10-rolling-2020.01.01-abcdef",
  mode: "preview",
  packageFormat: "deb",
  releaseTarget: (relative) => `/publish/${relative}`,
};

afterEach(() => {
  fs.readdir.mockReset().mockResolvedValue([]);
  fs.rm.mockReset().mockResolvedValue(undefined);
});

test("removes a misplaced DEB preview with allowed contents", async () => {
  fs.readdir.mockResolvedValueOnce(["metadata.json"]);
  await removeMisplacedDebPreview(options);
  expect(fs.rm).toHaveBeenCalledWith(
    "/publish/el10/x86_64/previews/epel10-rolling-2020.01.01-abcdef",
    { recursive: true, force: true },
  );
});

test("skips ineligible or empty previews and missing paths", async () => {
  await removeMisplacedDebPreview({ ...options, mode: "stable" });
  await removeMisplacedDebPreview({ ...options, packageFormat: "rpm" });
  await removeMisplacedDebPreview(options);
  fs.readdir.mockRejectedValueOnce(Object.assign(new Error("missing"), { code: "ENOENT" }));
  await removeMisplacedDebPreview(options);
  expect(fs.rm).not.toHaveBeenCalled();
});

test("rejects unexpected preview contents and other read errors", async () => {
  fs.readdir.mockResolvedValueOnce(["unexpected.rpm"]);
  await expect(removeMisplacedDebPreview(options)).rejects.toThrow("unexpected files");
  fs.readdir.mockRejectedValueOnce(Object.assign(new Error("denied"), { code: "EACCES" }));
  await expect(removeMisplacedDebPreview(options)).rejects.toThrow("denied");
});
