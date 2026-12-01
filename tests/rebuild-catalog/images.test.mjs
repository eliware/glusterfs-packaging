import { expect, test } from "@jest/globals";
import buildCatalogImages from "../../src/rebuild-catalog/images.mjs";

const imageRecord = (overrides = {}) => ({
  built: "2026-12-01T12:00:00Z",
  image: {
    repository: "ghcr.io/eliware/gluster",
    digest: "sha256:default",
    package_candidate: "candidate",
    distribution: "rocky",
  },
  ...overrides,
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
    ["failed:rocky", "2026-12-01T13:00:00Z"],
    ["retry:rocky", "2026-12-01T12:00:00Z"],
    ["null-date:rocky", null],
  ]);
  expect(buildCatalogImages(records, failures).map(({ image }) => image.digest)).toEqual([
    "sha256:latest",
    "sha256:null-date",
    "sha256:retry",
  ]);
  expect(buildCatalogImages(records, failures)[0].built).toBe("2026-12-01T16:00:00Z");
});
