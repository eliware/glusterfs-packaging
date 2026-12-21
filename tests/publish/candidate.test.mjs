import { afterEach, beforeEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

let settings;
const readOptions = jest.fn(() => settings);
const env = jest.fn(
  (name, fallback = "") =>
    ({ CONTAINER_VALIDATION_FILE: "/container.json", VALIDATION_FILE: "/validation.json" })[name] ??
    fallback,
);
const exists = jest.fn(async () => true);
const run = jest.fn(async () => ({ stdout: "true\n" }));
const runInteractive = jest.fn();
const writeActiveGeneration = jest.fn();
const acquireLock = jest.fn(async () => jest.fn());
const switchTarget = jest.fn();
const copyRelease = jest.fn();
const copyOptional = jest.fn();
const copyProvenance = jest.fn();
const removeMisplacedDebPreview = jest.fn();
const writeGenerationRecord = jest.fn();
const removeExpiredPreviewGenerations = jest.fn();
jest.unstable_mockModule("../../src/publish/candidate/retention/misplaced-deb.mjs", () => ({
  default: removeMisplacedDebPreview,
}));
jest.unstable_mockModule("../../src/publish/candidate/retention/expired-previews.mjs", () => ({
  default: removeExpiredPreviewGenerations,
}));
const createFilesystem = jest.fn(() => ({
  copyRelease,
  copyOptional,
  copyProvenance,
  removeMisplacedDebPreview,
  writeGenerationRecord,
  removeExpiredPreviewGenerations,
}));
const publishPackages = jest.fn(async () => "/validation.json");
const publishFull = jest.fn();
const publishPackage = jest.fn();
jest.unstable_mockModule("node:crypto", () => ({ randomUUID: () => "12345678-uuid" }));
jest.unstable_mockModule("node:fs/promises", () => ({ mkdir: jest.fn(), readdir: jest.fn() }));
jest.unstable_mockModule("../../src/publication/lock.mjs", () => ({ default: acquireLock }));
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    env,
    exists,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["repoRoot"],
}));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    env,
    exists,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/exists.mjs", () => ({
  default: (() => ({
    env,
    exists,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["exists"],
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({
  default: (() => ({
    env,
    exists,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["run"],
}));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({
    env,
    exists,
    repoRoot: "/repo",
    run,
    runInteractive,
  }))()["runInteractive"],
}));
jest.unstable_mockModule("../../src/publish/candidate/active-generation.mjs", () => ({
  default: writeActiveGeneration,
}));
jest.unstable_mockModule("../../src/metadata/version/with-version.mjs", () => ({
  default: (() => ({
    withMetadataVersion: (value) => value,
  }))()["withMetadataVersion"],
}));
jest.unstable_mockModule("../../src/publication/switch.mjs", () => ({ default: switchTarget }));
jest.unstable_mockModule("../../src/publish/candidate/filesystem.mjs", () => ({
  default: createFilesystem,
}));
jest.unstable_mockModule("../../src/publish/candidate/full-catalog.mjs", () => ({
  default: publishFull,
}));
jest.unstable_mockModule("../../src/publish/candidate/package/catalog.mjs", () => ({
  default: publishPackage,
}));
jest.unstable_mockModule("../../src/publish/candidate/options.mjs", () => ({
  default: readOptions,
}));
jest.unstable_mockModule("../../src/publish/candidate/package/artifacts.mjs", () => ({
  default: publishPackages,
}));
const { default: publishCandidate } = await import("../../src/publish/candidate.mjs");

const defaults = () => ({
  candidate: "candidate-1",
  debRoot: "/deb",
  digest: "sha256:image",
  image: "ghcr.io/example/gluster:1",
  mode: "stable",
  packageFormat: "rpm",
  packageOnly: false,
  provenanceRoot: "/provenance",
  provenanceUrl: "/provenance.json",
  rpmDir: "/rpm",
  rpmOnly: false,
  version: "15.2.0",
  publishRoot: "/publish",
});
const reset = () => {
  settings = defaults();
  for (const mock of [
    readOptions,
    env,
    exists,
    run,
    runInteractive,
    writeActiveGeneration,
    acquireLock,
    switchTarget,
    createFilesystem,
    publishPackages,
    publishFull,
    publishPackage,
    copyRelease,
    copyOptional,
    copyProvenance,
    removeMisplacedDebPreview,
    writeGenerationRecord,
    removeExpiredPreviewGenerations,
  ])
    mock.mockClear();
  readOptions.mockImplementation(() => settings);
  env.mockImplementation(
    (name, fallback = "") =>
      ({ CONTAINER_VALIDATION_FILE: "/container.json", VALIDATION_FILE: "/validation.json" })[
        name
      ] ?? fallback,
  );
  exists.mockResolvedValue(true);
  run.mockResolvedValue({ stdout: "true\n" });
  acquireLock.mockResolvedValue(jest.fn());
  createFilesystem.mockReturnValue({
    copyRelease,
    copyOptional,
    copyProvenance,
    removeMisplacedDebPreview,
    writeGenerationRecord,
    removeExpiredPreviewGenerations,
  });
  createFilesystem.mockImplementation((options) => {
    options.releaseTarget("release");
    return {
      copyRelease,
      copyOptional,
      copyProvenance,
      removeMisplacedDebPreview,
      writeGenerationRecord,
      removeExpiredPreviewGenerations,
    };
  });
  publishPackages.mockImplementation(async (options) => {
    options.switchTarget("/target", "/source");
    return "/validation.json";
  });
  publishFull.mockResolvedValue(undefined);
  publishPackage.mockResolvedValue(undefined);
};
beforeEach(() => {
  reset();
  jest.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

test("publishes a complete candidate and writes the active generation", async () => {
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await publishCandidate();
  await publishFull.mock.calls[0][0].removeMisplacedDebPreview();
  expect(removeMisplacedDebPreview).toHaveBeenCalled();
  expect(publishFull).toHaveBeenCalledWith(
    expect.objectContaining({
      candidate: "candidate-1",
      containerValidationFile: "/container.json",
      validationFile: "/validation.json",
    }),
  );
  expect(removeExpiredPreviewGenerations).not.toHaveBeenCalled();
  expect(writeActiveGeneration).toHaveBeenCalledWith(
    expect.objectContaining({
      metadataPath: path.join("/publish", "metadata/active-generation.json"),
      generation: expect.any(String),
    }),
  );
  expect(output).toHaveBeenCalledWith(expect.stringContaining("Published candidate candidate-1"));
  expect(acquireLock.mock.results[0].value).toBeDefined();
});

test("publishes a preview RPM only and removes old preview generations", async () => {
  settings.mode = "preview";
  settings.rpmOnly = true;
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await publishCandidate();
  expect(removeExpiredPreviewGenerations).toHaveBeenCalled();
  expect(publishFull).not.toHaveBeenCalled();
  expect(publishPackage).not.toHaveBeenCalled();
  expect(output).toHaveBeenCalledWith(expect.stringContaining("Published RPM candidate"));
});

test("publishes package-only catalogs with the configured validation file", async () => {
  settings.packageOnly = true;
  env.mockImplementation((name, fallback = "") =>
    name === "VALIDATION_FILE" ? "/package-validation.json" : fallback,
  );
  await publishCandidate();
  expect(publishPackage).toHaveBeenCalledWith(
    expect.objectContaining({
      validationFile: "/package-validation.json",
      packageFormat: "rpm",
    }),
  );
  expect(publishFull).not.toHaveBeenCalled();
});

test("rejects missing roots and non Git worktrees before taking a lock", async () => {
  exists.mockResolvedValue(false);
  await expect(publishCandidate()).rejects.toThrow("publication root does not exist");
  exists.mockResolvedValue(true);
  run.mockResolvedValue({ stdout: "false\n" });
  await expect(publishCandidate()).rejects.toThrow("not a Git worktree");
  run.mockResolvedValue({ stdout: "\n" });
  await expect(publishCandidate()).rejects.toThrow("unknown");
  expect(acquireLock).not.toHaveBeenCalled();
});

test("releases the publication lock when package publication fails", async () => {
  const release = jest.fn();
  acquireLock.mockResolvedValue(release);
  publishPackages.mockRejectedValue(new Error("copy failed"));
  await expect(publishCandidate()).rejects.toThrow("copy failed");
  expect(release).toHaveBeenCalledTimes(1);
});
