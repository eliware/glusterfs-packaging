import { expect, test } from "@jest/globals";
import createImageBuildArguments from "../../../../src/conductor/image/buildkit/arguments.mjs";

const fields = {
  base_image: "quay.io/centos/centos:stream10",
  base_image_digest: `sha256:${"a".repeat(64)}`,
  packaging_commit: "b".repeat(40),
  source_ref: "v12.0",
  source_commit: "c".repeat(40),
  package_candidate: "epel10-stable-12.0",
  package_provenance: "https://repo/provenance.json",
  version: "12.0",
  rpm_repo_url: "https://repo/epel10/12.0/",
  rpm_metadata_sha256: "d".repeat(64),
  deb_repo_url: "https://repo/debian/12.0/",
};

test("creates pinned RPM image arguments", () => {
  expect(
    createImageBuildArguments({ lane: { format: "rpm" }, distribution: "centos", fields }),
  ).toEqual([
    `BASE_IMAGE=${fields.base_image}`,
    `BASE_IMAGE_RESOLVED=${fields.base_image}@${fields.base_image_digest}`,
    `BASE_IMAGE_DIGEST=${fields.base_image_digest}`,
    "DISTRIBUTION=centos",
    `PACKAGING_COMMIT=${fields.packaging_commit}`,
    `SOURCE_REF=${fields.source_ref}`,
    `SOURCE_COMMIT=${fields.source_commit}`,
    `PACKAGE_CANDIDATE=${fields.package_candidate}`,
    `PACKAGE_PROVENANCE=${fields.package_provenance}`,
    `RELEASE_VERSION=${fields.version}`,
    `RPM_REPO_URL=${fields.rpm_repo_url}`,
    `RPM_METADATA_SHA256=${fields.rpm_metadata_sha256}`,
  ]);
});

test("creates DEB image arguments and rejects invalid lane inputs", () => {
  expect(
    createImageBuildArguments({ lane: { format: "deb" }, distribution: "ubuntu", fields }),
  ).toContain(`DEB_REPO_URL=${fields.deb_repo_url}`);
  expect(() => createImageBuildArguments({ lane: { format: "other" }, fields })).toThrow(
    "RPM or DEB lane",
  );
  expect(() => createImageBuildArguments({ lane: null, fields })).toThrow("RPM or DEB lane");
  expect(() =>
    createImageBuildArguments({
      lane: { format: "rpm" },
      fields: { ...fields, base_image_digest: "" },
    }),
  ).toThrow("verified SHA256 digest");
  expect(() =>
    createImageBuildArguments({
      lane: { format: "rpm" },
      fields: { ...fields, base_image_digest: "latest" },
    }),
  ).toThrow("verified SHA256 digest");
});
