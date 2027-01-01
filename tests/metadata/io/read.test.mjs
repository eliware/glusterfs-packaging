import { test, expect, jest } from "@jest/globals";
const readFile = jest.fn();
jest.unstable_mockModule("node:fs/promises", () => ({ readFile }));
const { default: read } = await import("../../../src/metadata/io/read.mjs");
test("accepts current records without converting other formats", async () => {
  const record = { metadata_version: "0.1.0", schema: 1 };
  readFile.mockResolvedValueOnce(JSON.stringify(record)).mockResolvedValueOnce("{}");
  await expect(read("/fixture")).resolves.toEqual(record);
  await expect(read("/fixture")).rejects.toThrow("unsupported");
  readFile
    .mockRejectedValueOnce(Object.assign(Error("missing"), { code: "ENOENT" }))
    .mockRejectedValueOnce(Error("denied"));
  await expect(read("/fixture", { allowMissing: true })).resolves.toBeNull();
  await expect(read("/fixture", { allowMissing: true })).rejects.toThrow("denied");
});
