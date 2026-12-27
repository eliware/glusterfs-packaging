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
    if (file.endsWith("catalog.json"))
      return {
        images: [
          {
            source_commit: "source-sha",
            image: {
              digest: `sha256:${"a".repeat(64)}`,
              reference: "ghcr.io/eliware/debian-gluster:11.2",
              distribution: "debian",
              package_candidate: "debian-stable-11.2",
            },
          },
        ],
      };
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

const imageResult = (digest = `sha256:${"a".repeat(64)}`) => ({
  digest,
  image: "ghcr.io/eliware/debian-gluster:11.2",
  container_validation: validation(),
});

test("validates published package and image artifacts", async () => {
  const deps = dependencies();
  const lane = {
    id: "debian-stable",
    version: "11.2",
    sourceCommit: "source-sha",
    format: "deb",
    distribution: "debian",
  };
  const log = jest.fn();

  await validatePublishedArtifacts({
    results: [
      {
        status: "fulfilled",
        value: {
          package: { provenance: "debian/provenance.json" },
          smoke: validation(),
          images: { debian: { provenance: "debian/image-provenance.json", result: imageResult() } },
        },
      },
    ],
    lanes: [lane],
    publicationRoot: "/publication",
    publishedPackageRoot: () => "/package",
    log,
    dependencies: deps,
  });

  expect(deps.exists).toHaveBeenCalledWith(expect.stringMatching(/package.+dists.+Release/));
  expect(deps.findReleaseConsistencyIssues).toHaveBeenCalledWith({
    checkpoints: {
      "debian-stable": expect.objectContaining({ package: expect.any(Object) }),
    },
    catalog: {
      images: [
        {
          source_commit: "source-sha",
          image: {
            digest: `sha256:${"a".repeat(64)}`,
            reference: "ghcr.io/eliware/debian-gluster:11.2",
            distribution: "debian",
            package_candidate: "debian-stable-11.2",
          },
        },
      ],
    },
  });
  expect(log).toHaveBeenCalledWith("final publication validation passed", "1 lanes");
});

test("collects package, lane, and image publication failures", async () => {
  const deps = dependencies({
    exists: jest.fn(async (file) => !file.endsWith("repomd.xml")),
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
    { id: "deb-stable", format: "deb", distribution: "debian" },
    { id: "unavailable", format: "deb", distribution: "ubuntu" },
    { id: "failed-message", format: "deb", distribution: "ubuntu" },
  ];
  const rpmImages = {
    "centos-stream": { result: imageResult() },
    rocky: { result: imageResult() },
    alma: { result: imageResult() },
    oracle: { provenance: "oracle.json", result: imageResult() },
  };
  const results = [
    {
      status: "fulfilled",
      value: {
        package: { provenance: "package.json" },
        smoke: validation(true),
        image_failures: [
          { distribution: "centos-stream" },
          { distribution: "rocky", provenance: "rocky.json" },
        ],
        images: rpmImages,
        image_results: [
          {
            distribution: "oracle",
            ...imageResult("invalid-digest"),
            container_validation: { invalid: true },
          },
        ],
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
    "final publication validation failed: catalog consistency issue; rpm-stable: missing published package metadata; rpm-stable package provenance: missing run_id; rpm-stable: package provenance run_id is null; rpm-stable: rpm-stable package validation invalid; rpm-stable/centos-stream: missing image failure provenance; rpm-stable/rocky image failure provenance: provenance unreadable; rpm-stable/alma: missing image provenance; rpm-stable/alma: missing catalog image record; rpm-stable/oracle image provenance: missing run_id; rpm-stable/oracle: missing image digest; rpm-stable/oracle: rpm-stable/oracle container validation invalid; rpm-stable/oracle: missing catalog image record; deb-stable: missing package provenance link; deb-stable: deb-stable package validation invalid; deb-stable/debian: missing image provenance; deb-stable/debian: missing image digest; deb-stable/debian: Cannot read properties of undefined (reading 'container_validation'); deb-stable/debian: missing catalog image record; unavailable: lane did not complete successfully: lane did not finish; failed-message: lane did not complete successfully: [object Object]",
  );
});
