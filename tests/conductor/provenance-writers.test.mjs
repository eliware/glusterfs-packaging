import { test, expect, jest } from "@jest/globals";
import createLaneProvenanceWriters from "../../src/conductor/provenance-writers.mjs";

test("binds package and image provenance dependencies", async () => {
  const writePackage = jest.fn(async () => "package");
  const writeImage = jest.fn(async () => "image");
  const writeImageFailure = jest.fn(async () => "failure");
  const writers = createLaneProvenanceWriters({
    runId: "run1",
    repoRoot: "/repo",
    run: jest.fn(),
    readFile: jest.fn(),
    writeFile: jest.fn(),
    log: jest.fn(),
    packageRepositoryUrl: jest.fn(),
    env: jest.fn(),
    mkdir: jest.fn(),
    exists: jest.fn(),
    runInteractive: jest.fn(),
    rm: jest.fn(),
    dryRun: false,
    skipPublication: false,
    baseImages: {},
    baseImageDigests: {},
    writePackage,
    writeImage,
    writeImageFailure,
  });
  await writers.writeProvenance("lane", "candidate", {}, "validation");
  await writers.writeImageProvenance("lane", {}, "debian", "package-url");
  await writers.writeImageFailureProvenance("lane", "debian", "candidate", new Error("failed"));
  expect(writePackage).toHaveBeenCalledWith(expect.objectContaining({ runId: "run1", smoke2: [] }));
  expect(writeImage).toHaveBeenCalledWith(
    expect.objectContaining({ runId: "run1", distribution: "debian" }),
  );
  expect(writeImageFailure).toHaveBeenCalledWith(
    expect.objectContaining({ dryRun: false, skipPublication: false, baseImages: {} }),
  );
});
