const stable = { catalog: { packages: [] }, lane: { id: "epel10-stable" } };
import { test, expect, jest } from "@jest/globals";
import validatePublishedArtifacts from "../../src/conductor/final-validation.mjs";

const validation = (invalid = false) => ({
  run_id: "run-1",
  checks: [],
  distributions: [],
  invalid,
});

const dependencies = (overrides = {}) => ({
  exists: jest.fn(async () => true),
  readMetadata: jest.fn(async (file) => {
    if (file.endsWith("catalog.json")) return stable.catalog;

    return { schema: 1, record: { run_id: "run-1" }, files: [], checksums_sha256: {} };
  }),
  assertMetadataDocument: jest.fn((document, label, required) => {
    if (document?.invalid) throw new Error(`${label} invalid`);
    for (const field of required)
      if (!(field in document)) throw new Error(`${label} missing ${field}`);
  }),
  assertValidationRecord: jest.fn((document, { label }) => {
    if (document?.invalidRecord) throw new Error(`${label} record invalid`);
  }),
  findReleaseConsistencyIssues: jest.fn(() => []),
  publicationFile: (root, relative) => `${root}/${relative}`,
  ...overrides,
});

test("validates published package artifacts", async () => {
  const deps = dependencies();
  const lane = {
    ...stable.lane,
    version: "11.2",
    sourceCommit: "source-sha",
    format: "rpm",
    distribution: "epel10",
  };
  const log = jest.fn();

  await validatePublishedArtifacts({
    results: [
      {
        status: "fulfilled",
        value: {
          package: { provenance: "epel10/provenance.json" },
          smoke: validation(),
        },
      },
    ],
    lanes: [lane],
    publicationRoot: "/publication",
    publishedPackageRoot: () => "/package",
    log,
    dependencies: deps,
  });

  expect(deps.exists).toHaveBeenCalledWith(expect.stringMatching(/package.+repomd/));
  expect(deps.findReleaseConsistencyIssues).toHaveBeenCalledWith({
    checkpoints: {
      "epel10-stable": expect.objectContaining({ package: expect.any(Object) }),
    },
    catalog: stable.catalog,
  });
  expect(log).toHaveBeenCalledWith("final publication validation passed", "1 lanes");
});

test("collects package, lane, and image publication failures", async () => {
  const deps = dependencies({
    exists: jest.fn(async (file) => !file.includes("rpm-stable")),
    findReleaseConsistencyIssues: jest.fn(() => ["catalog consistency issue"]),
    readMetadata: jest.fn(async (file) => {
      if (file.endsWith("catalog.json"))
        return { images: [{ image: { digest: `sha256:${"b".repeat(64)}` } }] };
      if (file.endsWith("rocky.json")) throw new Error("provenance unreadable");
      if (file.endsWith("oracle.json"))
        return { schema: 1, record: {}, files: [], checksums_sha256: {} };
      return { schema: 1, record: { run_id: null }, files: [], checksums_sha256: {} };
    }),
    assertMetadataDocument: jest.fn((document, label) => {
      if (document?.invalid) throw new Error(`${label} invalid`);
    }),
    assertValidationRecord: jest.fn((document, { label }) => {
      if (document?.invalidRecord) throw new Error(`${label} record invalid`);
    }),
  });
  const lanes = [
    { id: "rpm-stable", format: "rpm", distribution: "centos" },
    { id: "deb-stable", format: "rpm", distribution: "epel10" },
    { id: "unavailable", format: "rpm", distribution: "ubuntu" },
    { id: "failed-message", format: "rpm", distribution: "ubuntu" },
  ];
  const results = [
    {
      status: "fulfilled",
      value: {
        package: { provenance: "package.json" },
        smoke: validation(true),
      },
    },
    { status: "fulfilled", value: { smoke: validation(true), images: {} } },
    { status: "rejected", reason: new Error("lane did not finish") },
    {
      status: "rejected",
      reason: { code: "NO_MESSAGE" },
    },
  ];

  await expect(
    validatePublishedArtifacts({
      results,
      lanes,
      publicationRoot: "/publication",
      publishedPackageRoot: (lane) => `/packages/${lane.id}`,
      log: jest.fn(),
      dependencies: deps,
    }),
  ).rejects.toThrow(
    "final publication validation failed: catalog consistency issue; rpm-stable: missing published package metadata; rpm-stable package provenance: missing run_id; rpm-stable: package provenance run_id is null; rpm-stable: rpm-stable package validation invalid; deb-stable: missing package provenance link; deb-stable: deb-stable package validation invalid; unavailable: lane did not complete successfully: lane did not finish; failed-message: lane did not complete successfully: [object Object]",
  );
});
