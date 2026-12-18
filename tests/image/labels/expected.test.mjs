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

import {
  test as m_src_image_labels_mjs_test,
  expect as m_src_image_labels_mjs_expect,
} from "@jest/globals";
import { default as m_src_image_labels_mjs_expectedImageLabels } from "../../../src/image/labels/expected.mjs";
import { default as m_src_image_labels_mjs_validateImageLabels } from "../../../src/image/labels/validate.mjs";
const m_src_image_labels_mjs_inputs = {
  packageFormat: "rpm",
  version: "11.2",
  baseImageReference: "quay.io/example:10@sha256:" + "b".repeat(64),
  baseImageDigest: "sha256:" + "a".repeat(64),
  distribution: "centos-stream",
  packagingCommit: "packaging-commit",
  sourceRef: "v11.2",
  sourceCommit: "source-commit",
  packageCandidate: "epel10-stable-11.2",
  packageProvenance: "https://example.test/provenance.json",
  repositoryUrl: "https://example.test/el10/x86_64/stable/",
  repositoryMetadataSha256: "metadata-sha256",
};
m_src_image_labels_mjs_test(
  "expected image labels cover immutable package and source inputs",
  () => {
    const labels = m_src_image_labels_mjs_expectedImageLabels(m_src_image_labels_mjs_inputs);
    m_src_image_labels_mjs_expect(labels["org.eliware.gluster.package-candidate"]).toBe(
      m_src_image_labels_mjs_inputs.packageCandidate,
    );
    m_src_image_labels_mjs_expect(labels["org.eliware.gluster.rpm-metadata-sha256"]).toBe(
      m_src_image_labels_mjs_inputs.repositoryMetadataSha256,
    );
  },
);
m_src_image_labels_mjs_test("image labels reject missing or mismatched values", () => {
  const expected = m_src_image_labels_mjs_expectedImageLabels(m_src_image_labels_mjs_inputs);
  m_src_image_labels_mjs_expect(() =>
    m_src_image_labels_mjs_validateImageLabels({}, expected),
  ).toThrow("missing=");
  m_src_image_labels_mjs_expect(() =>
    m_src_image_labels_mjs_validateImageLabels(
      {
        ...expected,
        "org.opencontainers.image.version": "wrong",
      },
      expected,
    ),
  ).toThrow("mismatched=org.opencontainers.image.version");
  m_src_image_labels_mjs_expect(
    m_src_image_labels_mjs_validateImageLabels(expected, expected),
  ).toEqual(expected);
});
