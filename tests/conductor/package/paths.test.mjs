import { test, expect } from "@jest/globals";
import createPackagePaths from "../../../src/conductor/package/paths.mjs";

const paths = () => createPackagePaths((_name, fallback) => fallback);

test("builds stable and preview RPM repository paths", () => {
  const api = paths();
  const stable = api.publishedPackageRoot({
    id: "el10-stable",
    version: "1",
    format: "rpm",
    distribution: "epel10",
    channel: "stable",
  });
  const preview = api.publishedPackageRoot({
    id: "el10-preview",
    version: "2",
    format: "rpm",
    distribution: "epel10",
    channel: "preview",
  });
  expect(stable).toContain("el10/x86_64/stable");
  expect(stable).toContain("stable");
  expect(preview).toContain("previews");
  expect(preview).toContain("el10-preview-2");
  expect(
    api.publishedRepositoryPath({
      id: "x",
      version: "1",
      format: "rpm",
      distribution: "epel10",
      channel: "stable",
    }),
  ).toContain("repomd.xml");
  expect(
    api.packageRepositoryUrl({
      id: "x",
      version: "1",
      format: "rpm",
      distribution: "epel10",
      channel: "preview",
    }),
  ).toBe("/el10/x86_64/previews/x-1/");
  expect(
    api.packageRepositoryUrl({
      id: "x",
      version: "1",
      format: "rpm",
      distribution: "epel10",
      channel: "stable",
    }),
  ).toBe("/el10/x86_64/stable/");
});
