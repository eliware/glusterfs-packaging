import { expect, test } from "@jest/globals";
import expectedImageLabels from "../../../src/conductor/image/expected-labels.mjs";

const fields = {
  version: "12.0",
  packaging_commit: "a".repeat(40),
  base_image_digest: `sha256:${"b".repeat(64)}`,
  base_image: "debian:12",
  source_ref: "v12.0",
  source_commit: "c".repeat(40),
  package_candidate: "debian-stable-12.0",
  package_provenance: "https://repo/provenance.json",
  rpm_repo_url: "https://repo/rpm/",
  rpm_metadata_sha256: "d".repeat(64),
  deb_repo_url: "https://repo/deb/",
};

test("creates RPM and DEB provenance label expectations", () => {
  expect(
    expectedImageLabels({ lane: { format: "rpm" }, distribution: "centos", fields }),
  ).toMatchObject({
    "org.opencontainers.image.revision": fields.packaging_commit,
    "org.eliware.gluster.rpm-repository": fields.rpm_repo_url,
    "org.eliware.gluster.rpm-metadata-sha256": fields.rpm_metadata_sha256,
    "org.eliware.gluster.distribution": "centos",
  });
  expect(
    expectedImageLabels({ lane: { format: "deb" }, distribution: "ubuntu", fields }),
  ).toMatchObject({
    "org.eliware.gluster.deb-repository": fields.deb_repo_url,
  });
  expect(() =>
    expectedImageLabels({ lane: { format: "other" }, distribution: "x", fields }),
  ).toThrow("RPM or DEB lane");
});
