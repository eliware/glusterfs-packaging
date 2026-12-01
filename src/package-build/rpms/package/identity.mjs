import path from "node:path";

export default async function assertConfiguredPackageIdentity({
  packageVersionOverride,
  readFile,
  sourceDir,
}) {
  if (!packageVersionOverride) return;
  const makefile = await readFile(path.posix.join(sourceDir, "Makefile"), "utf8");
  const version = makefile.match(/^PACKAGE_VERSION = (.+)$/m)?.[1]?.trim();
  const release = makefile.match(/^PACKAGE_RELEASE = (.+)$/m)?.[1]?.trim();
  const expected = packageVersionOverride.match(
    /^(\d+\.\d+(?:\.\d+)?|\d{4}\.\d{2}\.\d{2})-?(?:0\.git([0-9a-f]+))?$/i,
  );
  const expectedVersion = expected?.[1] || packageVersionOverride;
  const expectedRelease = expected?.[2] ? `0.git${expected[2]}` : "0";
  if (version !== expectedVersion || release !== expectedRelease)
    throw new Error(
      `configured RPM identity ${version}-${release} does not match expected ${expectedVersion}-${expectedRelease}`,
    );
}
