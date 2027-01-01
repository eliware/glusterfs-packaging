import { expect, jest, test } from "@jest/globals";
import publishCandidateGeneration from "../../../src/publish/candidate/publish.mjs";

test("dispatches package, catalog, and generation publication in order", async () => {
  const order = [];
  const mark = (name, value) =>
    jest.fn(async () => {
      order.push(name);
      return value;
    });
  const env = jest.fn((_name, fallback) => fallback);
  const input = {
    options: {
      rpmDir: "/rpm",
      candidate: "candidate-1",
      mode: "stable",
      packageFormat: "rpm",
      packageOnly: true,
      rpmOnly: false,
      version: "27.0.0",
      releaseTarget: "/release",
    },
    generation: "generation-1",
    containerValidationFile: "/container.json",
    publishRoot: "/publish",
    repoRoot: "/repo",
    env,
    exists: async () => true,
    readdir: async () => [],
    runInteractive: jest.fn(),
    publishPackages: mark("packages", "/validation.json"),
    publishFull: mark("full"),
    publishPackage: mark("package"),
    removeExpiredPreviewGenerations: mark("expire"),
    removeMisplacedDebPreview: jest.fn(),
    switchTarget: jest.fn(),
    copyRelease: jest.fn(),
    copyOptional: mark("key"),
    copyProvenance: jest.fn(),
    writeGenerationRecord: mark("record"),
    writeActiveGeneration: mark("active"),
  };
  await publishCandidateGeneration(input);
  expect(order).toEqual(["packages", "package", "key", "record", "active"]);
});
