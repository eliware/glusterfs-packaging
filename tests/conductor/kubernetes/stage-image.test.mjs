import { test, expect } from "@jest/globals";
import stage from "../../../src/conductor/kubernetes/stage-image.mjs";
test("accepts only a mounted RPM repository and the pinned builder", () => {
  const environment = {
    RPM_BUILDER_IMAGE: "ghcr.io/eliware/glusterfs-el10-package-builder@sha256:" + "a".repeat(64),
    CONDUCTOR_SMOKE_DISTRIBUTION: "centos-stream-10",
  };
  expect(stage({ repoDir: "/repo", environment })).toBe(environment.RPM_BUILDER_IMAGE);
  expect(() => stage({ environment })).toThrow("pinned");
  for (const change of [
    { CONDUCTOR_SMOKE_DISTRIBUTION: "unknown" },
    { RPM_BUILDER_IMAGE: "untrusted:latest" },
  ])
    expect(() => stage({ repoDir: "/repo", environment: { ...environment, ...change } })).toThrow(
      "pinned",
    );
});
