import { expect, jest, test } from "@jest/globals";
const atomicWrite = jest.fn();
jest.unstable_mockModule("../../../src/lib/atomic-write.mjs", () => ({
  default: (() => ({ atomicWrite }))()["atomicWrite"],
}));
const { default: writeActiveGeneration } =
  await import("../../../src/publish/candidate/active-generation.mjs");

test("writes versioned active-generation metadata", async () => {
  atomicWrite.mockReset();
  await writeActiveGeneration({
    metadataPath: "/publish/metadata/active-generation.json",
    generation: "generation-1",
  });
  expect(atomicWrite).toHaveBeenCalledWith(
    "/publish/metadata/active-generation.json",
    expect.any(String),
  );
  const metadata = JSON.parse(atomicWrite.mock.calls[0][1]);
  expect(metadata).toMatchObject({ schema: 1, generation: "generation-1" });
  expect(metadata.updated).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
  expect(metadata.metadata_version).toBeDefined();
});
