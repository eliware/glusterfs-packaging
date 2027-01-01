import { test, expect, jest } from "@jest/globals";
import fn from "../../../src/write/catalog/record.mjs";
test("retains package provenance and excludes image fields", async () => {
  const args = new Map(
    Object.entries({
      distribution: "epel10",
      "package-format": "rpm",
      provenance: "/proof",
      generation: "123",
      "source-ref": "v11",
      "source-commit": "a".repeat(40),
      "validation-file": "proof",
    }),
  );
  const validation = { repository_integrity: {}, provenance_verification: {} };
  const { record, publicationGeneration } = await fn({
    args,
    required: (k) => args.get(k),
    settings: { candidate: "c", channel: "preview" },
    read: async () => JSON.stringify(validation),
    validate: jest.fn(),
  });
  expect(record).toMatchObject({
    ...validation,
    rpm_repo: "/el10/x86_64/previews/c/",
    source: { ref: "v11", commit: "a".repeat(40) },
    package: { format: "rpm", provenance: { url: "/proof" } },
  });
  expect(record).not.toHaveProperty("image");
  expect(publicationGeneration).toBe("123");
});
test("rejects unknown source identity before reading validation", async () => {
  const read = jest.fn();
  await expect(
    fn({ args: new Map([["source-commit", "unknown"]]), settings: {}, read }),
  ).rejects.toThrow("source-commit");
  expect(read).not.toHaveBeenCalled();
});
