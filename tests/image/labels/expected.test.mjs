import { test, expect } from "@jest/globals";
import expectedImageLabels from "../../../src/image/labels/expected.mjs";

const common = {
  version: "11.2",
  baseImageReference: "debian:12",
  baseImageDigest: "sha256:base",
  distribution: "debian",
  packagingCommit: "packaging-sha",
  sourceRef: "v11.2",
  sourceCommit: "source-sha",
  packageCandidate: "debian-stable-11.2",
  packageProvenance: "provenance.json",
  repositoryUrl: "https://repo.example/packages",
};

test("builds RPM labels and uses the default repository metadata value", () => {
  const labels = expectedImageLabels({ ...common, packageFormat: "rpm" });
  expect(labels["org.eliware.gluster.rpm-repository"]).toBe(common.repositoryUrl);
  expect(labels["org.eliware.gluster.rpm-metadata-sha256"]).toBe("");
  expect(labels["org.eliware.gluster.package-provenance"]).toBe("provenance.json");
});

test("builds Debian labels and excludes RPM metadata", () => {
  const labels = expectedImageLabels({
    ...common,
    packageFormat: "deb",
    repositoryMetadataSha256: "ignored",
  });
  expect(labels["org.eliware.gluster.deb-repository"]).toBe(common.repositoryUrl);
  expect(labels).not.toHaveProperty("org.eliware.gluster.rpm-repository");
  expect(labels).not.toHaveProperty("org.eliware.gluster.rpm-metadata-sha256");
});
