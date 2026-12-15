import { test, expect, jest } from "@jest/globals";
import writeImageFailureProvenance from "../../../../src/conductor/write/image/failure-provenance.mjs";

jest.useFakeTimers();
jest.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));

const options = (overrides = {}) => ({
  lane: { id: "lane1", sourceRef: "main", sourceCommit: "abc" },
  distribution: "debian",
  packageCandidate: "candidate1",
  error: new Error("build failed"),
  dryRun: false,
  skipPublication: false,
  env: () => "/publication",
  runId: "run1",
  baseImages: {},
  baseImageDigests: {},
  repoRoot: "/repo",
  mkdir: async () => {},
  writeFile: jest.fn(async () => {}),
  runInteractive: jest.fn(async () => {}),
  ...overrides,
});

test("writes and verifies a failed image record", async () => {
  const input = options({
    error: Object.assign(new Error("failed"), { base_key: "base", image_build_log: "/log" }),
    baseImages: { base: "image" },
    baseImageDigests: { base: "sha256:a" },
  });
  await expect(writeImageFailureProvenance(input)).resolves.toContain("/failure/provenance.json");
  expect(JSON.parse(input.writeFile.mock.calls[0][1])).toMatchObject({
    kind: "image-failure",
    base_image: "image",
    base_image_digest: "sha256:a",
  });
  expect(input.runInteractive).toHaveBeenCalledTimes(2);
});

test("writes a failure record when the error has no base image details", async () => {
  const input = options({ error: null });
  await writeImageFailureProvenance(input);
  expect(JSON.parse(input.writeFile.mock.calls[0][1])).toMatchObject({
    base_image: null,
    base_image_digest: null,
    error: "Image build failed. See the local conductor logs.",
  });
  expect(JSON.parse(input.writeFile.mock.calls[0][1])).not.toHaveProperty("log");
});

test.each([{ dryRun: true }, { skipPublication: true }])(
  "skips disabled failure records %j",
  async (flags) => {
    const input = options(flags);
    await expect(writeImageFailureProvenance(input)).resolves.toBe("");
    expect(input.writeFile).not.toHaveBeenCalled();
  },
);
