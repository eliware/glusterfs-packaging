import { test, expect, jest } from "@jest/globals";
import writePackageProvenance from "../../../src/conductor/write/package-provenance.mjs";

const lane = {
  id: "debian-stable",
  channel: "stable",
  version: "1",
  packageVersion: "1-1",
  sourceRef: "main",
  sourceCommit: "abc",
  workflow: "build.yml",
};
const base = (overrides = {}) => ({
  lane,
  candidate: "/candidate",
  result: { run_id: 7 },
  validationFile: "/candidate/validation.json",
  smoke2: [],
  runId: "run1",
  repoRoot: "/repo",
  run: async () => ({ stdout: "def\n" }),
  readFile: async () => JSON.stringify({ status: "passed" }),
  writeFile: jest.fn(async () => {}),
  log: jest.fn(),
  packageRepositoryUrl: () => "/stable/",
  ...overrides,
});

test("writes package provenance with validation and workflow links", async () => {
  const input = base();
  await writePackageProvenance(input);
  const record = JSON.parse(input.writeFile.mock.calls[0][1]);
  expect(record).toMatchObject({
    kind: "package",
    run_id: "run1",
    workflow_run_id: 7,
    validation: { status: "passed" },
  });
  expect(record.workflow_url).toContain("/7");
});

test("records missing validation and preview repository", async () => {
  const input = base({
    lane: { ...lane, channel: "preview" },
    readFile: async () => {
      throw new Error("missing");
    },
    result: {},
  });
  await writePackageProvenance(input);
  expect(JSON.parse(input.writeFile.mock.calls[0][1])).toMatchObject({
    validation: null,
    workflow_run_id: null,
    repository: "/stable/",
  });
});
