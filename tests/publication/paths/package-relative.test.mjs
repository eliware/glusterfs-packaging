import { test, expect } from "@jest/globals";
import packagePublicationRelativePath from "../../../src/publication/paths/package-relative.mjs";

test("builds stable and preview RPM publication paths", () => {
  expect(packagePublicationRelativePath({ packageFormat: "rpm", distribution: "epel10" })).toBe(
    "el10/x86_64/stable",
  );
  expect(
    packagePublicationRelativePath({
      packageFormat: "rpm",
      distribution: "epel10",
      channel: "preview",
      candidate: "epel10-rolling-2026.11.27-abcdef",
    }),
  ).toBe("el10/x86_64/previews/epel10-rolling-2026.11.27-abcdef");
  expect(
    packagePublicationRelativePath({
      packageFormat: "rpm",
      distribution: "epel10",
      channel: "preview",
      candidate: "rolling-abc",
    }),
  ).toBe("el10/x86_64/previews/rolling-abc");
});

test("builds Debian publication paths and validates required values", () => {
  expect(
    packagePublicationRelativePath({
      packageFormat: "deb",
      distribution: "debian",
      suite: "bookworm",
    }),
  ).toBe("debian/bookworm/amd64/stable");
  expect(
    packagePublicationRelativePath({
      packageFormat: "deb",
      distribution: "ubuntu",
      suite: "noble",
      channel: "preview",
      candidate: "ubuntu-preview-1",
    }),
  ).toBe("ubuntu/noble/amd64/previews/ubuntu-preview-1");
  expect(
    packagePublicationRelativePath({
      packageFormat: "deb",
      distribution: "debian",
      suite: "bookworm",
      channel: "preview",
      candidate: "rolling-abc",
    }),
  ).toBe("debian/bookworm/amd64/previews/rolling-abc");
  expect(
    packagePublicationRelativePath({
      packageFormat: "deb",
      distribution: "ubuntu",
      suite: "noble",
      channel: "preview",
      candidate: "rolling-abc",
    }),
  ).toBe("ubuntu/noble/amd64/previews/rolling-abc");
  expect(() => packagePublicationRelativePath({ distribution: "debian" })).toThrow(
    "package format is required",
  );
  expect(() => packagePublicationRelativePath({ packageFormat: "deb" })).toThrow(
    "package distribution is required",
  );
  expect(() =>
    packagePublicationRelativePath({
      packageFormat: "deb",
      distribution: "debian",
      channel: "preview",
    }),
  ).toThrow("preview candidate is required");
});

test("rejects unsupported package publication combinations", () => {
  expect(() =>
    packagePublicationRelativePath({ packageFormat: "deb", distribution: "debian" }),
  ).toThrow("unsupported package publication: deb/debian");
  expect(() =>
    packagePublicationRelativePath({ packageFormat: "zip", distribution: "debian" }),
  ).toThrow("unsupported package publication: zip/debian");
});

import {
  test as m_src_publication_paths_mjs_test,
  expect as m_src_publication_paths_mjs_expect,
} from "@jest/globals";
import { default as m_src_publication_paths_mjs_publicationFile } from "../../../src/publication/paths/file.mjs";
import { default as m_src_publication_paths_mjs_publicationRelativePath } from "../../../src/publication/paths/relative.mjs";
import m_src_publication_paths_mjs_path from "node:path";
m_src_publication_paths_mjs_test.each([
  ["/metadata/runs/run/image/provenance.json", "metadata/runs/run/image/provenance.json"],
  [
    "https://glusterfs.eliware.org/metadata/runs/run/image/provenance.json",
    "metadata/runs/run/image/provenance.json",
  ],
])("normalizes publication reference %s", (reference, expected) => {
  m_src_publication_paths_mjs_expect(
    m_src_publication_paths_mjs_publicationRelativePath(reference),
  ).toBe(expected);
});
m_src_publication_paths_mjs_test(
  "resolves a normalized publication file beneath the repository root",
  () => {
    m_src_publication_paths_mjs_expect(
      m_src_publication_paths_mjs_publicationFile(
        "/mnt/pvc/gluster-repository-http",
        "/metadata/runs/run/provenance.json",
      ),
    ).toBe(
      m_src_publication_paths_mjs_path.normalize(
        "/mnt/pvc/gluster-repository-http/metadata/runs/run/provenance.json",
      ),
    );
  },
);
m_src_publication_paths_mjs_test("rejects path traversal", () => {
  m_src_publication_paths_mjs_expect(() =>
    m_src_publication_paths_mjs_publicationRelativePath("/metadata/../secret"),
  ).toThrow("invalid publication path");
});
m_src_publication_paths_mjs_test("rejects missing and empty publication references", () => {
  m_src_publication_paths_mjs_expect(() =>
    m_src_publication_paths_mjs_publicationRelativePath(),
  ).toThrow("publication path is required");
  m_src_publication_paths_mjs_expect(() =>
    m_src_publication_paths_mjs_publicationRelativePath("/"),
  ).toThrow("invalid publication path");
});
