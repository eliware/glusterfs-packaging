import { expect, test } from "@jest/globals";
import resolvePackageBuilder from "../../../src/conductor/package/builder.mjs";

test("rejects package lanes without a supported distribution", () => {
  expect(() =>
    resolvePackageBuilder({ lane: { format: "rpm", distribution: "ubuntu" }, env: () => "" }),
  ).toThrow("unsupported package lane: rpm/ubuntu");
});

test("resolves approved builders without workflow names", () => {
  const builderImage = `ghcr.io/eliware/glusterfs-debian-bookworm-package-builder@sha256:${"a".repeat(64)}`;
  expect(
    resolvePackageBuilder({
      lane: { format: "deb", distribution: "debian" },
      env: () => builderImage,
    }),
  ).toEqual({ builderImage });
});

test("selects the approved Ubuntu package builder", () => {
  const builderImage = `ghcr.io/eliware/glusterfs-ubuntu-noble-package-builder@sha256:${"b".repeat(64)}`;
  expect(
    resolvePackageBuilder({
      lane: { format: "deb", distribution: "ubuntu" },
      env: (name) => (name === "UBUNTU_BUILDER_IMAGE" ? builderImage : ""),
    }),
  ).toEqual({ builderImage });
});

test("rejects an unpinned approved builder reference", () => {
  expect(() =>
    resolvePackageBuilder({
      lane: { format: "rpm", distribution: "epel10" },
      env: () => "ghcr.io/eliware/glusterfs-el10-package-builder:latest",
    }),
  ).toThrow("approved builder image");
});
