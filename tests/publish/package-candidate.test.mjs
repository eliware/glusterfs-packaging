import { afterEach, expect, jest, test } from "@jest/globals";
import path from "node:path";

const settings = {};
const present = new Set();
const readEnv = jest.fn((name, fallback = "") => settings[name] ?? fallback);
const has = jest.fn(async (file) => present.has(file));
const append = jest.fn(async () => {});
const read = jest.fn(async (file) => {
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
jest.unstable_mockModule("../../src/lib/values.mjs", () => ({ repoRoot: "/repo" }));
jest.unstable_mockModule("../../src/lib/env.mjs", () => ({ default: readEnv }));
jest.unstable_mockModule("../../src/lib/exists.mjs", () => ({ default: has }));
jest.unstable_mockModule("../../src/lib/run-interactive.mjs", () => ({
  default: executeInteractive,
}));
jest.unstable_mockModule("../../src/lib/run.mjs", () => ({ default: jest.fn() }));
jest.unstable_mockModule("../../src/validation-schema/assert-record.mjs", () => ({
  default: assertRecord,
}));
jest.unstable_mockModule("../../src/validation-schema/publication-status.mjs", () => ({
  default: markVerified,
}));
const snapshot = jest.fn(({ publish }) =>
  publish("/candidate", {
    distribution: "epel10",
    source_commit: "source",
    source_ref: "v11.2",
    version: "11.2",
    build_log: "/build.log",
  }),
);
jest.unstable_mockModule("../../src/publish/package-candidate/snapshot.mjs", () => ({
  default: snapshot,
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
  write.mockResolvedValue(undefined);
  executeInteractive.mockResolvedValue(undefined);
  assertRecord.mockReturnValue(undefined);
  markVerified.mockImplementation((record) => ({ ...record, verified: true }));
};
reset();
afterEach(reset);

test("verifies provenance and publishes an RPM candidate with diagnostics", async () => {
  settings.PUBLICATION_DEBUG_LOG = "/logs/publication.log";
  for (const file of [path.join(root, "rpm"), path.join(root, "validation.json"), "/build.log"])
    present.add(file);
  const environment = { EXISTING: "value" };
  const log = jest.fn();
  await publishCandidate("preview", "candidate-1", root, {
    root: "/repo",
    environment,
    append,
    log,
  });
  expect(append).toHaveBeenCalledTimes(6);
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
  expect(executeInteractive).toHaveBeenCalledTimes(3);
  expect(executeInteractive.mock.calls[0][1]).not.toContain("--asset");
  expect(executeInteractive.mock.calls[2][2].env).toMatchObject({
    PACKAGE_FORMAT: "rpm",
    PACKAGE_ONLY: "1",

    PROVENANCE_URL: "/el10/x86_64/previews/candidate-1/provenance.json",
    SOURCE_COMMIT: "source",
  });
  expect(log).toHaveBeenCalledWith("Published preview package candidate candidate-1");
});

test("rejects incomplete commands and unsigned directories before any writes", async () => {
  await expect(publishCandidate("", "candidate", root)).rejects.toThrow("usage:");
  present.add(path.join(root, "rpm"));
  snapshot.mockRejectedValueOnce(new Error("missing build proof"));
  await expect(publishCandidate("stable", "candidate", root)).rejects.toThrow(
    "missing build proof",
  );
  expect(write).not.toHaveBeenCalled();
  expect(executeInteractive).not.toHaveBeenCalled();
});

test("publishes a verified stable snapshot with the default environment", async () => {
  present.add(path.join(root, "validation.json"));
  const output = jest.spyOn(console, "log").mockImplementation(() => {});
  try {
    await publishCandidate("stable", "candidate-3", root);
    expect(output).toHaveBeenCalledWith("Published stable package candidate candidate-3");
    expect(executeInteractive).toHaveBeenCalledTimes(3);
  } finally {
    output.mockRestore();
  }
});
