import { expect, jest, test } from "@jest/globals";
import validateImageResult from "../../../../src/conductor/final-validation/image/result.mjs";

const input = (overrides = {}) => ({
  lane: { id: "deb", version: "11.2", sourceCommit: "source-sha" },
  distribution: "debian",
  imageResult: {
    digest: `sha256:${"a".repeat(64)}`,
    image: "ghcr.io/eliware/debian-gluster:11.2",
    provenance: "https://repo/provenance/image.json",
    package_provenance: "https://repo/provenance/package.json",
    base_image: "debian:12-slim",
    base_image_digest: `sha256:${"b".repeat(64)}`,
    container_validation: { run_id: "run-1", checks: {}, distributions: [] },
  },
  catalog: {
    images: [
      {
        source_commit: "source-sha",
        image: {
          digest: `sha256:${"a".repeat(64)}`,
          reference: "ghcr.io/eliware/debian-gluster:11.2",
          distribution: "debian",
          package_candidate: "deb-11.2",
          provenance: { url: "https://repo/provenance/image.json" },
          package_provenance: { url: "https://repo/provenance/package.json" },
          base_image: "debian:12-slim",
          base: { digest: `sha256:${"b".repeat(64)}`, short: "bbbbbbbb" },
        },
      },
    ],
  },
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
