import { afterEach, expect, jest, test } from "@jest/globals";

const readFile = jest.fn(async () => '{"passed":true}');
const rm = jest.fn(async () => {});
const parseJson = jest.fn(() => ({ passed: true }));
const writeAtomic = jest.fn(async () => {});
const stateFile = jest.fn(() => "/state/pending.json");
jest.unstable_mockModule("node:fs/promises", () => ({ readFile, rm }));
jest.unstable_mockModule("../../../../src/serialization/parse-json.mjs", () => ({
  default: (() => ({ parseJson }))()["parseJson"],
}));
jest.unstable_mockModule("../../../../src/local-image/result/write/atomic.mjs", () => ({
  default: writeAtomic,
}));
jest.unstable_mockModule("../../../../src/local-image/result/publication-state-file.mjs", () => ({
  default: stateFile,
}));
const { default: writeResult } =
  await import("../../../../src/local-image/result/write/result.mjs");

afterEach(() => {
  for (const method of [readFile, rm, parseJson, writeAtomic, stateFile]) method.mockClear();
  readFile.mockResolvedValue('{"passed":true}');
  parseJson.mockReturnValue({ passed: true });
  writeAtomic.mockResolvedValue(undefined);
  rm.mockResolvedValue(undefined);
});

const config = (overrides = {}) => ({
  runtime: "docker",
  image: "ghcr.io/eliware/gluster:11.2",
  validationFile: "/validation.json",
  outputFile: "/result.json",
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
  rpmRepoUrl: "",
  rpmMetadataSha256: "",
  debRepoUrl: "/debian/bookworm/stable/",
  buildLog: "/build.log",
  conductorRunId: "run-1",
  run: jest.fn(async () => ({ stdout: "ghcr.io/eliware/gluster@sha256:published\n" })),
  ...overrides,
});

test("writes a result with the digest that matches the image repository", async () => {
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  const input = config({
    requirePublishedDigest: true,
    run: jest.fn(async () => ({
      stdout: "ghcr.io/eliware/other@sha256:wrong\nghcr.io/eliware/gluster@sha256:published\n",
    })),
  });
  await writeResult(input);
  expect(readFile).toHaveBeenCalledWith("/validation.json", "utf8");
  expect(parseJson).toHaveBeenCalledWith('{"passed":true}', "container validation");
  expect(writeAtomic).toHaveBeenCalledWith(
    "/result.json",
    expect.objectContaining({ digest: "sha256:published", container_validation: { passed: true } }),
  );
  expect(rm).toHaveBeenCalledWith("/state/pending.json", { force: true });
  expect(output).toHaveBeenCalledWith(JSON.stringify(writeAtomic.mock.calls[0][1]));
  output.mockRestore();
});

test("uses a local digest when no published digest is required", async () => {
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  const input = config({
    image: "ghcr.io/eliware/gluster",
    run: jest.fn(async () => ({ stdout: "ghcr.io/eliware/other@sha256:wrong\n" })),
  });
  await writeResult(input);
  expect(writeAtomic.mock.calls[0][1].digest).toBe("local");
  output.mockRestore();
});

test("rejects a missing published digest when publication requires one", async () => {
  const input = config({
    requirePublishedDigest: true,
    run: jest.fn(async () => ({ stdout: "" })),
  });
  await expect(writeResult(input)).rejects.toThrow(
    "no published digest found for ghcr.io/eliware/gluster:11.2",
  );
  expect(readFile).not.toHaveBeenCalled();
});
