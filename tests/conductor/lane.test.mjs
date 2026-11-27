import path from "node:path";
import { jest, test, expect } from "@jest/globals";
import createFsPromisesMock from "../../test-fixtures/mocks/fs-promises.mjs";
const fs = createFsPromisesMock(jest);
jest.unstable_mockModule("node:fs/promises", () => fs.api);
const { default: createLaneImageRecorder } = await import("../../src/conductor/lane.mjs");
const createRecorder = (overrides = {}) =>
  createLaneImageRecorder({
    baseImages: {
      centos: "quay.io/example/centos:latest",
    },
    baseImageDigests: {
      centos: "sha256:base",
    },
    enqueuePublication: async (_label, operation) => operation(),
    lane: {
      id: "epel10-stable",
      channel: "stable",
      version: "11.2",
      sourceRef: "v11.2",
      sourceCommit: "source-commit",
    },
    pathRoot: "/tmp/repository",
    repoRoot: "/tmp/packaging",
    runId: "run-1",
    runInteractive: async () => {},
    tempDir: async () => "/tmp/container-validation",
    validationFile: "/tmp/validation.json",
    ...overrides,
  });
test("lane image recorder rejects results without an immutable image digest", async () => {
  const recordImage = createRecorder();
  await expect(
    recordImage(
      {
        image: "ghcr.io/eliware/example:11.2",
      },
      "centos",
      "",
      "centos",
      "",
    ),
  ).rejects.toThrow("no immutable digest for centos");
});
test("lane image recorder publishes through the serialized callback", async () => {
  const pathRoot = "/tmp/conductor-lane";
  await fs.api.mkdir(path.join(pathRoot, "metadata"), { recursive: true });
  await fs.api.writeFile(
    path.join(pathRoot, "metadata/active-generation.json"),
    JSON.stringify({
      generation: "generation-1",
    }),
  );
  const calls = [];
  const recordImage = createRecorder({
    pathRoot,
    repoRoot: pathRoot,
    lane: {
      id: "epel10-stable",
      channel: "stable",
      version: "11.2",
      sourceRef: "v11.2",
      sourceCommit: "source-commit",
      suite: "main",
    },
    enqueuePublication: async (label, operation) => {
      calls.push(label);
      await operation();
    },
    runInteractive: async (...args) => {
      calls.push(args[1]);
      if (args[1][0].endsWith("write-catalog.mjs"))
        await fs.api.writeFile(args[1][args[1].indexOf("--output") + 1], "{}");
    },
    tempDir: async () => {
      const directory = path.join(pathRoot, "container-validation");
      await fs.api.mkdir(directory, { recursive: true });
      return directory;
    },
  });
  await recordImage(
    {
      image: "ghcr.io/eliware/example:11.2",
      digest: "sha256:image",
      container_validation: {
        status: "passed",
      },
    },
    "centos",
    "/metadata/image/provenance.json",
    "centos",
    "/metadata/package/provenance.json",
  );
  expect(calls[0]).toBe("epel10-stable/centos");
  expect(calls.filter(Array.isArray)).toHaveLength(3);
  expect(
    JSON.parse(await fs.api.readFile(path.join(pathRoot, "metadata/catalog.json"), "utf8")),
  ).toEqual({});
});

test("lane image recorder omits an absent suite flag", async () => {
  const pathRoot = "/tmp/conductor-lane-without-suite";
  await fs.api.mkdir(path.join(pathRoot, "metadata"), { recursive: true });
  await fs.api.writeFile(
    path.join(pathRoot, "metadata/active-generation.json"),
    JSON.stringify({ generation: "generation-2" }),
  );
  const recordImage = createRecorder({
    pathRoot,
    lane: {
      id: "ubuntu-stable",
      channel: "stable",
      version: "11.2",
      sourceRef: "v11.2",
      sourceCommit: "source-commit",
    },
    tempDir: async () => {
      const directory = path.join(pathRoot, "container-validation");
      await fs.api.mkdir(directory, { recursive: true });
      return directory;
    },
    runInteractive: async (_command, args) => {
      if (args[0].endsWith("write-catalog.mjs"))
        await fs.api.writeFile(args[args.indexOf("--output") + 1], "{}");
    },
  });
  await recordImage(
    {
      image: "ghcr.io/eliware/example:11.2",
      digest: "sha256:image",
      container_validation: { status: "passed" },
    },
    "ubuntu",
    "/metadata/image/provenance.json",
    "centos",
    "/metadata/package/provenance.json",
  );
  expect(
    JSON.parse(await fs.api.readFile(path.join(pathRoot, "metadata/catalog.json"), "utf8")),
  ).toEqual({});
});
