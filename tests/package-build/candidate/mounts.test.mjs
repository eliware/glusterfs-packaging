import { test, expect } from "@jest/globals";
import createCandidateMounts from "../../../src/package-build/candidate/mounts.mjs";

test("creates common and isolated build mounts", () => {
  const mounts = createCandidateMounts({
    settings: { candidateDir: "/candidate", workspaceDir: "/workspace" },
    paths: { cacheDir: "/cache", checkoutDir: "/checkout" },
    repoRoot: "/repo",
    hostNode: "/node",
    readEnv: (_key, fallback) => fallback,
  });
  expect(mounts.commonMounts).toEqual([
    "--mount",
    "type=bind,src=/node,dst=/host-node,readonly",
    "--mount",
    "type=bind,src=/repo,dst=/packaging,readonly",
    "--mount",
    "type=bind,src=/workspace,dst=/workspace",
    "--mount",
    "type=bind,src=/candidate,dst=/candidate",
  ]);
  expect(mounts.buildMounts).toContain("/workspace:rw,exec,size=10g");
  expect(mounts.buildMounts).toContain("type=bind,src=/cache,dst=/cache-disk");
  expect(mounts.buildMounts).toContain("type=bind,src=/checkout,dst=/checkout");
});
test("uses the configured build workspace size", () => {
  const { buildMounts } = createCandidateMounts({
    settings: { candidateDir: "/candidate", workspaceDir: "/workspace" },
    paths: { cacheDir: "/cache", checkoutDir: "/checkout" },
    repoRoot: "/repo",
    hostNode: "/node",
    readEnv: (key, fallback) => (key === "BUILD_TMPFS_SIZE" ? "4g" : fallback),
  });
  expect(buildMounts).toContain("/workspace:rw,exec,size=4g");
});
