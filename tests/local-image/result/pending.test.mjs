import { afterEach, expect, jest, test } from "@jest/globals";
const writeAtomic = jest.fn(async () => {});
const stateFile = jest.fn(() => "/tmp/publication.json");
jest.unstable_mockModule("../../../src/local-image/result/write/atomic.mjs", () => ({
  default: writeAtomic,
}));
jest.unstable_mockModule("../../../src/local-image/result/publication-state-file.mjs", () => ({
  default: stateFile,
}));
const { default: method } = await import("../../../src/local-image/result/pending.mjs");
afterEach(() => {
  writeAtomic.mockClear();
  stateFile.mockClear();
});
test("writes a pending image publication record", async () => {
  const config = {
    image: "ghcr.io/eliware/gluster:11.2",
    aliases: ["ghcr.io/eliware/gluster:stable"],
    version: "11.2",
    distribution: "debian",
    packageFormat: "deb",
    packageCandidate: "candidate",
    packageProvenance: "provenance.json",
    baseImage: "debian:12",
    baseImageDigest: "sha256:base",
    sourceRef: "v11.2",
    sourceCommit: "source",
    packagingCommit: "packaging",
    rpmRepoUrl: "https://example.test/rpm",
    rpmMetadataSha256: "rpm-hash",
    debRepoUrl: "https://example.test/deb",
    buildLog: "build.log",
    validationFile: "validation.json",
    runtime: "docker",
    conductorRunId: "run-1",
    outputFile: "result.json",
  };
  await method(config);
  expect(stateFile).toHaveBeenCalledWith(config);
  expect(writeAtomic).toHaveBeenCalledWith(
    "/tmp/publication.json",
    expect.objectContaining({
      status: "pending",
      image: config.image,
      aliases: config.aliases,
      package_format: "deb",
      conductor_run_id: "run-1",
    }),
  );
  expect(writeAtomic.mock.calls[0][1].created).toMatch(/^\d{4}-\d\d-/);
});
test("defaults aliases to an empty list", async () => {
  await method({
    image: "image",
    version: "1",
  });
  expect(writeAtomic.mock.calls[0][1].aliases).toEqual([]);
});
