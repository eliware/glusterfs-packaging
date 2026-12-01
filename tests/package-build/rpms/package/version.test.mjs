import { expect, jest, test } from "@jest/globals";
import writeRpmPackageVersion from "../../../../src/package-build/rpms/package/version.mjs";

const setup = (packageVersionOverride) => ({
  packageVersionOverride,
  rm: jest.fn(async () => {}),
  sourceDir: "/source",
  writeFile: jest.fn(async () => {}),
});

test.each([
  ["1.2", "v1.2-0\n"],
  ["1.2.3", "v1.2.3-0\n"],
  ["2026.11.27-0.gitabc123", "v2026.11.27-0-gabc123\n"],
])("writes the RPM VERSION value for %s", async (version, value) => {
  const input = setup(version);
  await writeRpmPackageVersion(input);
  expect(input.writeFile).toHaveBeenCalledWith("/source/VERSION", value);
  expect(input.rm).not.toHaveBeenCalled();
});

test("removes VERSION when no override exists", async () => {
  const input = setup(null);
  await writeRpmPackageVersion(input);
  expect(input.rm).toHaveBeenCalledWith("/source/VERSION", { force: true });
  expect(input.writeFile).not.toHaveBeenCalled();
});

test("rejects unsupported RPM version overrides", async () => {
  await expect(writeRpmPackageVersion(setup("invalid"))).rejects.toThrow(
    "unsupported RPM package version override: invalid",
  );
});
