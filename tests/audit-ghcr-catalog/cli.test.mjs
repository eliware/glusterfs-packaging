import { expect, jest, test } from "@jest/globals";
const audit = jest.fn();
jest.unstable_mockModule("../../src/audit-ghcr-catalog/audit.mjs", () => ({ default: audit }));
const { default: runCli } = await import("../../src/audit-ghcr-catalog/cli.mjs");
test.each([0, 1])("prints the report and returns the exit code for %i orphans", async (count) => {
  const log = jest.spyOn(console, "log").mockImplementation(() => {});
  try {
    const orphans = count
      ? [{ reference: "example:v1", createdAt: "today", digest: "fixture" }]
      : [];
    audit.mockResolvedValueOnce({ catalogImages: new Set(), ghcrImages: orphans, orphans });
    expect(await runCli()).toBe(count);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("Orphans: " + (count || "none")));
  } finally {
    log.mockRestore();
  }
});
