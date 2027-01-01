import { expect, test } from "@jest/globals";
import resolvePackageBuilder from "../../../src/conductor/package/builder.mjs";

test("rejects package lanes without a supported distribution", () => {
  expect(() =>
    resolvePackageBuilder({ lane: { format: "rpm", distribution: "ubuntu" }, env: () => "" }),
  ).toThrow("unsupported package lane: rpm/ubuntu");
});

test("resolves approved builders without workflow names", () => {
  const builderImage = `ghcr.io/eliware/glusterfs-packaging@sha256:${"a".repeat(64)}`;
  expect(
    resolvePackageBuilder({
      lane: { format: "rpm", distribution: "epel10" },
      env: () => builderImage,
    }),
  ).toEqual({ builderImage });
});

test("rejects an unpinned approved builder reference", () => {
  expect(() =>
    resolvePackageBuilder({
      lane: { format: "rpm", distribution: "epel10" },
      env: () => "ghcr.io/eliware/glusterfs-packaging:latest",
    }),
  ).toThrow("approved conductor image");
});
