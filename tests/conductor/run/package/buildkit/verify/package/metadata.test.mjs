import { expect, jest, test } from "@jest/globals";

const verifyDeb = jest.fn();
const verifyRpm = jest.fn();
jest.unstable_mockModule(
  "../../../../../../../src/conductor/run/package/buildkit/verify/deb-metadata.mjs",
  () => ({ default: verifyDeb }),
);
jest.unstable_mockModule(
  "../../../../../../../src/conductor/run/package/buildkit/verify/rpm-metadata.mjs",
  () => ({ default: verifyRpm }),
);
const { default: verifyPackageMetadata } =
  await import("../../../../../../../src/conductor/run/package/buildkit/verify/package/metadata.mjs");

test.each(["rpm", "deb"])("dispatches %s metadata verification", async (format) => {
  const input = { lane: { format } };
  await verifyPackageMetadata(input);
  expect(format === "rpm" ? verifyRpm : verifyDeb).toHaveBeenCalledWith(input);
});

test("rejects unsupported package formats", async () => {
  await expect(verifyPackageMetadata({ lane: { format: "unknown" } })).rejects.toThrow(
    "unsupported package format: unknown",
  );
});
