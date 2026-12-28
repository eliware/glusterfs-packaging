import { expect, test } from "@jest/globals";
import validateWorkflowPackage from "../../../../src/conductor/workflow/validation/package.mjs";

const environment = {
  BUILDER_IMAGE: `ghcr.io/eliware/glusterfs-el10-package-builder@sha256:${"d".repeat(64)}`,
  PACKAGE_FORMAT: "rpm",
  TARGET_OS: "el10",
  SOURCE_COMMIT: "b".repeat(40),
  LANE: "rpm-stable",
};

test("validates package details and the approved builder image", () => {
  expect(validateWorkflowPackage(environment)).toMatchObject({
    upstreamCommit: environment.SOURCE_COMMIT,
    lane: "rpm-stable",
  });
  expect(() => validateWorkflowPackage({ ...environment, BUILDER_IMAGE: "invalid" })).toThrow(
    "approved builder image",
  );
});

test("rejects an incompatible target and package format", () => {
  expect(() => validateWorkflowPackage({ ...environment, TARGET_OS: "debian" })).toThrow(
    "RPM builds require",
  );
  expect(() => validateWorkflowPackage({ ...environment, PACKAGE_FORMAT: "zip" })).toThrow(
    "PACKAGE_FORMAT must be",
  );
  expect(() => validateWorkflowPackage({ ...environment, SOURCE_COMMIT: "short" })).toThrow(
    "SOURCE_COMMIT must be",
  );
  expect(() => validateWorkflowPackage({ ...environment, BUILDER_IMAGE: "" })).toThrow(
    "BUILDER_IMAGE is required",
  );
});

test("accepts the supported Debian and Ubuntu builder images", () => {
  for (const [target, image] of [
    ["debian", "ghcr.io/eliware/glusterfs-debian-bookworm-package-builder"],
    ["ubuntu", "ghcr.io/eliware/glusterfs-ubuntu-noble-package-builder"],
  ])
    expect(
      validateWorkflowPackage({
        ...environment,
        PACKAGE_FORMAT: "deb",
        TARGET_OS: target,
        BUILDER_IMAGE: `${image}@sha256:${"e".repeat(64)}`,
      }).lane,
    ).toBe("rpm-stable");
});
