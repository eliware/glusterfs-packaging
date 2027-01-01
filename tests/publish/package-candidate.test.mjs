import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const present = new Set();
const readEnv = jest.fn((name, fallback = "") => settings[name] ?? fallback);
const has = jest.fn(async (file) => present.has(file));
const append = jest.fn(async () => {});
const read = jest.fn(async (file) => {
  if (file.endsWith("result.json"))
    return JSON.stringify({
      package_format: "rpm",
      version: "11.2",
      distribution: "epel10",
      suite: "stable",
      validation: { status: "passed" },
      build_log: "/build.log",
      source_ref: "v11.2",
      source_commit: "source",
    });
  if (file.endsWith("validation.json")) return JSON.stringify({ checks: {}, distributions: [] });
  if (file.endsWith(".provenance-record.json")) return JSON.stringify({ candidate: "candidate-1" });
  throw new Error(`unexpected file: ${file}`);
});
const write = jest.fn(async () => {});
const executeInteractive = jest.fn(async () => {});
const assertRecord = jest.fn();
const markVerified = jest.fn((record) => ({ ...record, verified: true }));
jest.unstable_mockModule("node:fs/promises", () => ({
  appendFile: append,
  readFile: read,
  writeFile: write,
}));
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({
  repoRoot: (() => ({
    env: readEnv,
    exists: has,
    repoRoot: "/repo",
    runInteractive: executeInteractive,
  }))()["repoRoot"],
}));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    repoRoot: "/repo",
    runInteractive: executeInteractive,
  }))()["env"],
}));
jest.unstable_mockModule("../../src/lib/exists.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    repoRoot: "/repo",
    runInteractive: executeInteractive,
  }))()["exists"],
}));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: (() => ({
    env: readEnv,
    exists: has,
    repoRoot: "/repo",
    runInteractive: executeInteractive,
  }))()["runInteractive"],
}));
jest.unstable_mockModule("../../src/validation-schema/assert-record.mjs", () => ({
  default: (() => ({
    assertValidationRecord: assertRecord,
    markPublicationVerified: markVerified,
  }))()["assertValidationRecord"],
}));
jest.unstable_mockModule("../../src/validation-schema/publication-status.mjs", () => ({
  default: (() => ({
    assertValidationRecord: assertRecord,
    markPublicationVerified: markVerified,
  }))()["markPublicationVerified"],
}));
const { default: publishCandidate } = await import("../../src/publish/package-candidate.mjs");

const root = path.join("/", "candidate");
const reset = () => {
  settings.PUBLICATION_DEBUG_LOG = "";
  present.clear();
  for (const method of [
    readEnv,
    has,
    append,
    read,
    write,
    executeInteractive,
    assertRecord,
    markVerified,
  ])
    method.mockClear();
  has.mockImplementation(async (file) => present.has(file));
  read.mockImplementation(async (file) => {
    if (file.endsWith("result.json"))
      return JSON.stringify({
        package_format: "rpm",
        version: "11.2",
        distribution: "epel10",
        suite: "stable",
        validation: { status: "passed" },
        build_log: "/build.log",
        source_ref: "v11.2",
        source_commit: "source",
      });
    if (file.endsWith("validation.json")) return JSON.stringify({ checks: {}, distributions: [] });
    if (file.endsWith(".provenance-record.json"))
      return JSON.stringify({ candidate: "candidate-1" });
    throw new Error(`unexpected file: ${file}`);
  });
  write.mockResolvedValue(undefined);
  executeInteractive.mockResolvedValue(undefined);
  assertRecord.mockReturnValue(undefined);
  markVerified.mockImplementation((record) => ({ ...record, verified: true }));
};
reset();
afterEach(reset);

test("signs, verifies, and publishes an RPM candidate with diagnostics", async () => {
  settings.PUBLICATION_DEBUG_LOG = "/logs/publication.log";
  for (const file of [
    path.join(root, "rpm"),

    path.join(root, "validation.json"),
    "/build.log",
    path.join(root, "smoke-2.json"),
  ])
    present.add(file);
  const environment = { EXISTING: "value" };
  const log = jest.fn();
  await publishCandidate("preview", "candidate-1", root, {
    root: "/repo",
    environment,
    append,
    log,
  });
  expect(append).toHaveBeenCalledTimes(8);
  expect(assertRecord).toHaveBeenCalledWith(
    { checks: {}, distributions: [] },
    { coreField: "package_core", label: "rpm package" },
  );
  expect(write).toHaveBeenCalledWith(
    path.join(root, "validation.json"),
    expect.stringContaining('"verified": true'),
  );
  expect(write).toHaveBeenCalledWith(
    path.join(root, ".provenance-record.json"),
    expect.stringContaining('"candidate": "candidate-1"'),
  );
  expect(executeInteractive).toHaveBeenCalledTimes(4);
  expect(executeInteractive.mock.calls[1][1]).not.toContain("--asset");
  expect(executeInteractive.mock.calls[3][2].env).toMatchObject({
    PACKAGE_FORMAT: "rpm",
    PACKAGE_ONLY: "1",

    PROVENANCE_URL: "/el10/x86_64/previews/candidate-1/provenance.json",
    SOURCE_COMMIT: "source",
  });
  expect(log).toHaveBeenCalledWith("Published preview package candidate candidate-1");
});

test("rejects missing command arguments and candidates without packages", async () => {
  await expect(publishCandidate("", "candidate", root)).rejects.toThrow("usage:");
  await expect(publishCandidate("stable", "candidate", root)).rejects.toThrow(
    "candidate has no packages",
  );
});

test("uses default module dependencies when validation is absent", async () => {
  present.add(path.join(root, "rpm"));
  read.mockRejectedValueOnce(new Error("missing result"));
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  await publishCandidate("stable", "candidate-3", root);
  expect(output).toHaveBeenCalledWith("Published stable package candidate candidate-3");
  expect(executeInteractive.mock.calls[3][2].env).toMatchObject({
    PACKAGE_DISTRIBUTION: "epel10",
    SOURCE_REF: "unknown",
    SOURCE_COMMIT: "unknown",
  });
  output.mockRestore();
});
