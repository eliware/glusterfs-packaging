import { jest, test, expect } from "@jest/globals";
const fs = {
  access: jest.fn(),
  appendFile: jest.fn(),
  copyFile: jest.fn(),
  mkdir: jest.fn(),
  mkdtemp: jest.fn(),
  readFile: jest.fn(),
  readdir: jest.fn(async () => []),
  rm: jest.fn(),
  writeFile: jest.fn(),
};
jest.unstable_mockModule("node:fs/promises", () => fs);
const { readMetadata, writeMetadata } = await import("../../src/metadata/io.mjs");
const { METADATA_VERSION } = await import("../../src/metadata/version.mjs");

test("metadata IO versions and validates documents", async () => {
  fs.writeFile.mockResolvedValue(undefined);
  const written = await writeMetadata(
    "record.json",
    { schema: 1, run_id: "run-1" },
    { required: ["run_id"] },
  );
  expect(written.metadata_version).toBe(METADATA_VERSION);
  expect(fs.writeFile).toHaveBeenCalledWith(
    "record.json",
    expect.stringContaining('"run_id": "run-1"'),
  );
  fs.readFile.mockResolvedValue(JSON.stringify(written));
  const record = await readMetadata("record.json", { required: ["run_id"] });
  expect(record.run_id).toBe("run-1");
});

test("metadata IO can explicitly allow missing files", async () => {
  fs.readFile.mockRejectedValue(Object.assign(new Error("missing"), { code: "ENOENT" }));
  await expect(readMetadata("missing.json", { allowMissing: true })).resolves.toBeNull();
});
