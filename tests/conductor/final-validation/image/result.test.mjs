import history from "../../../../test-fixtures/image-history.mjs";
import { expect, jest, test } from "@jest/globals";
import validateImageResult from "../../../../src/conductor/final-validation/image/result.mjs";

const input = (overrides = {}) => ({
  ...history(),
  checkMetadataDocument: jest.fn(),
  checkValidationRecord: jest.fn(),
  failures: [],
  ...overrides,
});

test("accepts a valid image result recorded in the catalog", () => {
  const values = input();
  validateImageResult(values);
  expect(values.checkMetadataDocument).toHaveBeenCalledWith(
    values.imageResult.container_validation,
    "deb/debian container validation",
    ["run_id", "checks", "distributions"],
  );
  expect(values.checkValidationRecord).toHaveBeenCalledWith(
    values.imageResult.container_validation,
    { coreField: "container_core", label: "deb/debian container" },
  );
  expect(values.failures).toEqual([]);
});

test("reports a missing digest, invalid container record, and catalog entry", () => {
  const values = input({
    imageResult: undefined,
    catalog: { images: [] },
    checkMetadataDocument: () => {
      throw new Error("invalid smoke");
    },
  });
  validateImageResult(values);
  expect(values.failures).toEqual([
    "deb/debian: missing image digest",
    "deb/debian: invalid smoke",
    "deb/debian: missing catalog image record",
  ]);
});

test("rejects a matching digest from a different target or package candidate", () => {
  const values = input({
    catalog: {
      images: [
        {
          source_commit: "source-sha",
          image: {
            digest: `sha256:${"a".repeat(64)}`,
            reference: "ghcr.io/eliware/debian-gluster:11.2",
            distribution: "ubuntu",
            package_candidate: "other-11.2",
          },
        },
      ],
    },
  });
  validateImageResult(values);
  expect(values.failures).toContain("deb/debian: missing catalog image record");
});

test.each([
  ["provenance", { provenance: { url: "https://other/image.json" } }],
  ["package provenance", { package_provenance: { url: "https://other/package.json" } }],
  ["base image", { base_image: "other:latest" }],
  ["base digest", { base: { digest: `sha256:${"c".repeat(64)}` } }],
])("rejects an image catalog record with mismatched %s", (_name, image) => {
  const values = input({
    catalog: {
      images: [
        {
          source_commit: "source-sha",
          image: {
            ...input().catalog.images[0].image,
            ...image,
          },
        },
      ],
    },
  });
  validateImageResult(values);
  expect(values.failures).toContain("deb/debian: missing catalog image record");
});

test("rejects a malformed image digest", () => {
  const values = input({ imageResult: { digest: "sha256:short" } });
  validateImageResult(values);
  expect(values.failures).toContain("deb/debian: missing image digest");
});

test.each(["centos-stream", "rocky", "alma", "oracle", "debian", "ubuntu"])(
  "checks historical provenance for %s",
  (distribution) => {
    const make = () => input(history(distribution));
    const valid = make();
    validateImageResult(valid);
    expect(valid.failures).toEqual([]);
    for (const breakIdentity of [
      (v) => v.catalog.images.push(v.catalog.images[0]),
      (v) => (v.catalog.images[0].source_commit = "other"),
      (v) => (v.imageResult.provenance = "wrong"),
      (v) => (v.proof = undefined),
      (v) => (v.proof.run_id = "wrong"),
      (v) => (v.checkpoint = undefined),
      (v) => (v.imageResult.container_validation.run_id = "old"),
      (v) => (v.imageResult.package_candidate = "other"),
      (v) => (v.imageResult.base_image_digest = "other"),
      (v) => (v.proof.digest = "other"),
    ]) {
      const v = make();
      breakIdentity(v);
      validateImageResult(v);
      expect(v.failures).toHaveLength(1);
    }
  },
);
test("checks the flat source and direct build request", () => {
  const v = input();
  const record = v.catalog.images[0];
  delete record.source;
  record.source_commit = v.lane.sourceCommit;
  const r = v.imageResult;
  r.provenance = v.checkpoint.provenance;
  r.request_id = "123";
  r.attempt = 1;
  r.build = { provider: "buildkit", attempt: 1, request_id: "123", manifest_digest: r.digest };
  for (const key of ["workflow", "workflow_run_id", "workflow_url"]) delete v.proof[key];
  v.proof.build = r.build;
  validateImageResult(v);
  expect(v.failures).toEqual([]);
  r.attempt = 2;
  validateImageResult(v);
  expect(v.failures).toHaveLength(1);
});
