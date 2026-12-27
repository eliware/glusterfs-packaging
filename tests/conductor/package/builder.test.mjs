import { expect, jest, test } from "@jest/globals";
import resolvePackageBuilder from "../../../src/conductor/package/builder.mjs";

const digest = "a".repeat(64);

test.each([
  ["rpm", "epel10", "RPM_BUILDER_IMAGE", "ghcr.io/eliware/glusterfs-el10-package-builder"],
  [
    "deb",
    "debian",
    "DEBIAN_BUILDER_IMAGE",
    "ghcr.io/eliware/glusterfs-debian-bookworm-package-builder",
  ],
  [
    "deb",
    "ubuntu",
    "UBUNTU_BUILDER_IMAGE",
    "ghcr.io/eliware/glusterfs-ubuntu-noble-package-builder",
  ],
])("selects the approved builder for %s on %s", (format, distribution, variable, repository) => {
  const env = jest.fn(() => `${repository}@sha256:${digest}`);
  expect(resolvePackageBuilder({ lane: { format, distribution }, env })).toEqual({
    workflow: format === "rpm" ? "rpm-package-build.yml" : "deb-package-build.yml",
    builderImage: `${repository}@sha256:${digest}`,
  });
  expect(env).toHaveBeenCalledWith(variable, "");
});

test("rejects builder images without the approved immutable digest", () => {
  expect(() =>
    resolvePackageBuilder({
      lane: { format: "rpm", distribution: "epel10" },
      env: () => "ghcr.io/eliware/glusterfs-el10-package-builder:latest",
    }),
  ).toThrow("RPM_BUILDER_IMAGE must use the approved builder image with a SHA256 digest");
});
