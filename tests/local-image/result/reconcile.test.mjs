import { afterEach, beforeEach, test, expect, jest } from "@jest/globals";

const fs = { readFile: jest.fn() };
const parseJson = jest.fn((text) => JSON.parse(text));
const writeLocalImageResult = jest.fn(async () => {});
jest.unstable_mockModule("node:fs/promises", () => fs);
jest.unstable_mockModule("../../../src/serialization/parse-json.mjs", () => ({
  default: (() => ({ parseJson }))()["parseJson"],
}));
jest.unstable_mockModule("../../../src/local-image/result/write/result.mjs", () => ({
  default: writeLocalImageResult,
}));
const { default: reconcilePendingImagePublication } =
  await import("../../../src/local-image/result/reconcile.mjs");

beforeEach(() => {
  fs.readFile.mockReset();
  parseJson.mockClear();
  writeLocalImageResult.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("reconciles pending image publication and reads the result", async () => {
  const pending = {
    status: "pending",
    image: "ghcr.io/example/gluster:11.2",
    version: "11.2",
    distribution: "debian",
    package_format: "deb",
    package_candidate: "debian-stable-11.2",
    package_provenance: "package.json",
    base_image: "debian:12",
    base_image_digest: "sha256:base",
    source_ref: "v11.2",
    source_commit: "source-sha",
    packaging_commit: "packaging-sha",
    output_file: "/state/result.json",
  };
  const result = { digest: "sha256:published" };
  fs.readFile
    .mockResolvedValueOnce(JSON.stringify(pending))
    .mockResolvedValueOnce(JSON.stringify(result));

  await expect(reconcilePendingImagePublication("/state/pending.json", "docker")).resolves.toEqual(
    result,
  );
  expect(writeLocalImageResult).toHaveBeenCalledWith(
    expect.objectContaining({
      image: pending.image,
      aliases: [],
      runtime: "docker",
      outputFile: pending.output_file,
      publicationStateFile: "/state/pending.json",
      requirePublishedDigest: true,
      run: "docker",
    }),
  );
  expect(fs.readFile).toHaveBeenNthCalledWith(2, "/state/result.json", "utf8");
});

test("passes aliases and runtime from a pending record", async () => {
  const pending = {
    status: "pending",
    aliases: ["latest"],
    runtime: "podman",
    output_file: "/result.json",
  };
  fs.readFile.mockResolvedValueOnce(JSON.stringify(pending)).mockResolvedValueOnce("{}");
  await reconcilePendingImagePublication("/pending.json", jest.fn());
  expect(writeLocalImageResult).toHaveBeenCalledWith(
    expect.objectContaining({ aliases: ["latest"], runtime: "podman" }),
  );
});

test("rejects pending records with unsupported states", async () => {
  fs.readFile.mockResolvedValueOnce(JSON.stringify({ status: "complete" }));
  await expect(reconcilePendingImagePublication("/pending.json", "docker")).rejects.toThrow(
    "unsupported pending publication state: complete",
  );
  expect(writeLocalImageResult).not.toHaveBeenCalled();
});
