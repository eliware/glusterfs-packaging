import { test, expect } from "@jest/globals";
import findReleaseConsistencyIssues from "../../src/release/consistency.mjs";
const validState = () => ({
  checkpoints: {
    "debian-stable": {
      status: "published",
      package: {
        candidate_id: "debian-stable-11.2",
        provenance: "/debian/bookworm/stable/provenance.json",
      },
      images: {
        debian: {
          status: "published",
          provenance: "/metadata/runs/run/image-debian/provenance.json",
          result: {
            image: "ghcr.io/eliware/debian12-gluster:11.2",
            digest: "sha256:image",
          },
        },
      },
    },
  },
  catalog: {
    packages: [
      {
        candidate: "debian-stable-11.2",
      },
    ],
    images: [
      {
        image: {
          digest: "sha256:image",
          provenance: {
            url: "/metadata/runs/run/image-debian/provenance.json",
          },
        },
      },
    ],
  },
  report: {
    lanes_successful: 1,
    lanes_total: 1,
    image_count: 1,
    platforms: [
      {
        images: [
          {
            digest: "sha256:image",
          },
        ],
      },
    ],
  },
  provenanceDocuments: {
    "/debian/bookworm/stable/provenance.json": {},
    "/metadata/runs/run/image-debian/provenance.json": {},
  },
});
test("accepts consistent checkpoint, catalog, provenance, image, and report data", () => {
  expect(findReleaseConsistencyIssues(validState())).toEqual([]);
  expect(findReleaseConsistencyIssues({ ...validState(), provenanceDocuments: null })).toEqual([]);
});
test("reports missing image and provenance linkage", () => {
  const state = validState();
  state.catalog.images[0].image.digest = "sha256:other";
  delete state.provenanceDocuments["/metadata/runs/run/image-debian/provenance.json"];
  expect(findReleaseConsistencyIssues(state)).toEqual(
    expect.arrayContaining(["debian-stable/debian: missing catalog image record"]),
  );
});
test("ignores failed image checkpoints while validating published targets", () => {
  const state = validState();
  state.checkpoints["debian-stable"].images.rocky = {
    status: "failed",
    distribution: "rocky",
    error: "smoke test failed",
    provenance: "/metadata/runs/run/failure/provenance.json",
  };
  expect(findReleaseConsistencyIssues(state)).toEqual([]);
});

test("reports missing package links, image records, and report counts", () => {
  const issues = findReleaseConsistencyIssues({
    checkpoints: {
      lane: {
        status: "published",
        package: {},
        images: {
          debian: { status: "published", digest: "bad" },
          ubuntu: { status: "published", result: { digest: "tag-only" } },
        },
      },
      skipped: { status: "building" },
    },
    catalog: { packages: null, images: null },
    provenanceDocuments: {},
    report: {
      image_count: 0,
      platforms: [{ images: [{ digest: "sha256:unlisted" }, {}] }],
      lanes_successful: 2,
      lanes_total: 1,
    },
  });
  expect(issues).toEqual(
    expect.arrayContaining([
      "lane: missing catalog package record",
      "lane: missing package provenance",
      "lane/debian: missing image digest",
      "lane/ubuntu: missing image digest",
      "release report image_count does not match platform images",
      "release report image missing from catalog: sha256:unlisted",
      "release report successful lanes exceed total lanes",
    ]),
  );
});

test("checks package documents and each image provenance source", () => {
  const state = {
    checkpoints: {
      lane: {
        status: "published",
        package: { candidate_id: "c1", provenance: "/package.json" },
        images: {
          result: {
            status: "published",
            result: { digest: "sha256:one", provenance: "/image-result.json" },
          },
          checkpoint: {
            status: "published",
            provenance: "/image-checkpoint.json",
            digest: "sha256:two",
          },
          catalog: { status: "published", digest: "sha256:three" },
          noProvenance: { status: "published", digest: "sha256:four" },
        },
      },
    },
    catalog: {
      packages: [{ candidate: "c1" }],
      images: [
        { image: { digest: "sha256:one" } },
        { image: { digest: "sha256:two" } },
        { image: { digest: "sha256:three", provenance: { url: "/image-catalog.json" } } },
        { image: { digest: "sha256:four" } },
      ],
    },
    provenanceDocuments: { "/image-result.json": {} },
  };
  expect(findReleaseConsistencyIssues(state)).toEqual(
    expect.arrayContaining([
      "lane/checkpoint: missing image provenance document",
      "lane/catalog: missing image provenance document",
      "lane/noProvenance: missing image provenance",
      "lane: missing package provenance document",
    ]),
  );
});

test("accepts missing optional collections and report fields", () => {
  expect(
    findReleaseConsistencyIssues({
      report: { platforms: [{}], image_count: 0, lanes_successful: 0, lanes_total: 1 },
    }),
  ).toEqual([]);
  expect(
    findReleaseConsistencyIssues({
      checkpoints: { lane: { status: "published" } },
      catalog: {},
      report: {},
    }),
  ).toEqual(
    expect.arrayContaining([
      "lane: missing catalog package record",
      "lane: missing package provenance",
      "release report image_count does not match platform images",
    ]),
  );
});
