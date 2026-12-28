import { expect, jest, test } from "@jest/globals";
import createImageWorkflowEnvironment from "../../../../src/conductor/image/workflow-fields/environment.mjs";

test.each(["preview", "stable"])(
  "resolves the packaging commit and builds shared image inputs",
  async (channel) => {
    const run = jest.fn(async () => ({ stdout: "abc123\n" }));
    const common = await createImageWorkflowEnvironment({
      lane: { channel, version: "27.0.0", sourceRef: "v27.0.0", sourceCommit: "source" },
      image: "ghcr.io/example/image:27.0.0",
      imageCandidateId: "candidate-1",
      packageProvenanceUrl: "/package.json",
      publishedCandidate: "package-1",
      packageRepositoryRoot: "/packages",
      packageSigningKeyRoot: "/keys",
      baseKey: "base",
      baseImages: { base: "debian:12" },
      baseImageDigests: { base: "sha256:base" },
      workspaceRoot: "/workspace",
      run,
      repoRoot: "/repo",
    });
    expect(common).toMatchObject({
      channel,
      image_tag: "ghcr.io/example/image:27.0.0",
      packaging_commit: "abc123",
    });
    expect(run).toHaveBeenCalledWith("git", ["rev-parse", "HEAD"], { capture: true, cwd: "/repo" });
  },
);
