import imageTarget from "../../src/rebuild-catalog/image-target.mjs";
import { expect, test } from "@jest/globals";
import buildCatalogImages from "../../src/rebuild-catalog/images.mjs";

const imageRecord = (overrides = {}) => ({
  version: "11",
  source: { commit: "abc" },
  built: "2026-12-01T12:00:00Z",
  image: {
    repository: "ghcr.io/eliware/gluster",
    digest: "sha256:default",
    package_candidate: "candidate",
    distribution: "rocky",
  },
  ...overrides,
});

test("does not hide a successful image for a different source or version", () => {
  const failed = imageTarget({
    candidate: "candidate",
    distribution: "rocky",
    version: "11",
    source: { commit: "other" },
  });
  const failures = new Map([[failed, "2026-12-02T00:00:00Z"]]);
  const newer = imageRecord({
    version: "12",
    image: { ...imageRecord().image, digest: "sha256:new" },
  });
  expect(buildCatalogImages([imageRecord(), newer], failures)).toHaveLength(2);
});

test("filters failed builds, keeps later retries, and sorts unique image digests", () => {
  const records = [
    imageRecord({ built: "2026-12-01T10:00:00Z", image: { repository: "repo" } }),
    imageRecord({ built: "2026-12-01T11:00:00Z", image: { repository: "repo", digest: "" } }),
    imageRecord({ built: "2026-12-01T12:00:00Z", image: { digest: "sha256:no-repo" } }),
    imageRecord({
      built: "2026-12-01T12:00:00Z",
      image: {
        repository: "repo",
        digest: "sha256:failed",
        package_candidate: "failed",
        distribution: "rocky",
      },
    }),
    imageRecord({
      built: "2026-12-01T13:00:00Z",
      image: {
        repository: "repo",
        digest: "sha256:retry",
        package_candidate: "retry",
        distribution: "rocky",
      },
    }),
    imageRecord({
      built: "2026-12-01T14:00:00Z",
      image: {
        repository: "repo",
        digest: "sha256:null-date",
        package_candidate: "null-date",
        distribution: "rocky",
      },
    }),
    imageRecord({
      built: "2026-12-01T15:00:00Z",
      image: { repository: "repo", digest: "sha256:latest" },
    }),
    imageRecord({
      built: "2026-12-01T16:00:00Z",
      image: { repository: "repo", digest: "sha256:latest" },
    }),
  ];
  const failures = new Map([
    [
      imageTarget({
        candidate: "failed",
        distribution: "rocky",
        version: "11",
        source: { commit: "abc" },
      }),
      "2026-12-01T13:00:00Z",
    ],
    [
      imageTarget({
        candidate: "retry",
        distribution: "rocky",
        version: "11",
        source: { commit: "abc" },
      }),
      "2026-12-01T12:00:00Z",
    ],
    [
      imageTarget({
        candidate: "null-date",
        distribution: "rocky",
        version: "11",
        source: { commit: "abc" },
      }),
      null,
    ],
  ]);
  expect(buildCatalogImages(records, failures).map(({ image }) => image.digest)).toEqual([
    "sha256:latest",
    "sha256:null-date",
    "sha256:retry",
  ]);
  expect(buildCatalogImages(records, failures)[0].built).toBe("2026-12-01T16:00:00Z");
});
