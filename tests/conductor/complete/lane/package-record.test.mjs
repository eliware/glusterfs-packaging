import { expect, jest, test } from "@jest/globals";
import createPackageRecord from "../../../../src/conductor/complete/lane/package-record.mjs";

const setup = (overrides = {}) => ({
  packageCheckpoint: null,
  skipPublication: false,
  lane: { id: "lane", format: "rpm", sourceCommit: "abc", version: "1", packageVersion: "1-1" },
  baseImageReference: () => "base",
  baseDigest: () => "sha256:base",
  packageRepositoryUrl: () => "/repo/stable/",
  smoke: { status: "passed" },
  result: { validation: { status: "passed" } },
  smoke2: [{ status: "passed" }],
  candidate: "/candidate",
  run: jest.fn(async () => ({ stdout: "abc123 metadata\n" })),
  ...overrides,
});

test("creates published RPM records with repository metadata", async () => {
  const input = setup();
  await expect(createPackageRecord(input)).resolves.toMatchObject({
    status: "published",
    candidate_id: "lane-1",
    provenance: "/repo/stable/provenance.json",
    rpm_metadata_sha256: "abc123",
  });
  expect(input.run).toHaveBeenCalled();
});

test("creates an unpublished DEB candidate without RPM metadata", async () => {
  const input = setup({ skipPublication: true, lane: { ...setup().lane, format: "deb" } });
  const record = await createPackageRecord(input);
  expect(record.status).toBe("candidate");
  expect(record).not.toHaveProperty("rpm_metadata_sha256");
  expect(input.run).not.toHaveBeenCalled();
});

test("omits records for an existing package checkpoint", async () => {
  await expect(createPackageRecord(setup({ packageCheckpoint: {} }))).resolves.toBeUndefined();
});
