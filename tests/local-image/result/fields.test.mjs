import { expect, test } from "@jest/globals";
import imageFields from "../../../src/local-image/result/fields.mjs";

test("maps shared image fields in both directions", () => {
  const config = {
    version: "1",
    distribution: "debian",
    packageFormat: "deb",
    packageCandidate: "candidate",
    packageProvenance: "provenance",
    baseImage: "debian:12",
    baseImageDigest: "sha256:base",
    sourceRef: "v1",
    sourceCommit: "source",
    packagingCommit: "packaging",
    rpmRepoUrl: "",
    rpmMetadataSha256: "",
    debRepoUrl: "repo",
    buildLog: "build.log",
  };
  const record = {
    version: "1",
    distribution: "debian",
    package_format: "deb",
    package_candidate: "candidate",
    package_provenance: "provenance",
    base_image: "debian:12",
    base_image_digest: "sha256:base",
    source_ref: "v1",
    source_commit: "source",
    packaging_commit: "packaging",
    rpm_repo_url: "",
    rpm_metadata_sha256: "",
    deb_repo_url: "repo",
    build_log: "build.log",
  };
  expect(imageFields(config)).toEqual(record);
  expect(imageFields(record, true)).toEqual(config);
});
