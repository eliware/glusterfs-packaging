import { expect, jest, test } from "@jest/globals";

const verifyRpm = jest.fn();
jest.unstable_mockModule(
  "../../../../../../../src/conductor/run/package/buildkit/verify/rpm-metadata.mjs",
  () => ({ default: verifyRpm }),
);
const { default: verifyPackageMetadata } =
  await import("../../../../../../../src/conductor/run/package/buildkit/verify/package/metadata.mjs");

test.each(["rpm"])("dispatches %s metadata verification", async (format) => {
  const input = { lane: { format } };
  await verifyPackageMetadata(input);
  expect(verifyRpm).toHaveBeenCalledWith(input);
});

test("rejects unsupported package formats", async () => {
  await expect(verifyPackageMetadata({ lane: { format: "unknown" } })).rejects.toThrow(
    "unsupported package format: unknown",
  );
});
