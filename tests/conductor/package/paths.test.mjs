import { test, expect } from "@jest/globals";
import createPackagePaths from "../../../src/conductor/package/paths.mjs";

const paths = () => createPackagePaths((_name, fallback) => fallback);

test("builds stable and preview RPM repository paths", () => {
  const api = paths();
  const stable = api.publishedPackageRoot({
    id: "el10-stable",
    version: "1",
    format: "rpm",
    distribution: "centos-stream",
    channel: "stable",
  });
  const preview = api.publishedPackageRoot({
    id: "el10-preview",
    version: "2",
    format: "rpm",
    distribution: "centos-stream",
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
      distribution: "centos-stream",
      channel: "stable",
    }),
  ).toContain("repomd.xml");
  expect(
    api.packageRepositoryUrl({
      id: "x",
      version: "1",
      format: "rpm",
      distribution: "centos-stream",
      channel: "preview",
    }),
  ).toBe("/el10/x86_64/previews/x-1/");
  expect(
    api.packageRepositoryUrl({
      id: "x",
      version: "1",
      format: "rpm",
      distribution: "centos-stream",
      channel: "stable",
    }),
  ).toBe("/el10/x86_64/stable/");
});

test("builds stable and preview DEB repository paths", () => {
  const api = paths();
  const stable = api.publishedPackageRoot({
    id: "debian-stable",
    version: "1",
    format: "deb",
    channel: "stable",
    distribution: "debian",
    suite: "bookworm",
  });
  const preview = api.publishedPackageRoot({
    id: "debian-preview",
    version: "2",
    format: "deb",
    channel: "preview",
    distribution: "debian",
    suite: "bookworm",
  });
  expect(stable).toContain("bookworm");
  expect(preview).toContain("previews");
  expect(
    api.publishedRepositoryPath({
      id: "x",
      version: "1",
      format: "deb",
      channel: "stable",
      distribution: "debian",
      suite: "bookworm",
    }),
  ).toContain("Release");
  expect(
    api.packageRepositoryUrl({
      id: "x",
      version: "1",
      format: "deb",
      channel: "stable",
      distribution: "debian",
      suite: "bookworm",
    }),
  ).toBe("/debian/bookworm/amd64/stable/");
});

test("uses a configured publish root and custom preview candidate", () => {
  const api = createPackagePaths((name, fallback) =>
    name === "PUBLISH_ROOT" ? "/custom/publish" : fallback,
  );
  const lane = {
    id: "ubuntu-preview",
    version: "3",
    format: "deb",
    channel: "preview",
    distribution: "ubuntu",
    suite: "noble",
  };
  expect(api.publishedPackageRoot(lane)).toBe(
    "/custom/publish/ubuntu/noble/amd64/previews/ubuntu-preview-3",
  );
  expect(api.packageRepositoryUrl(lane, "candidate-4")).toBe(
    "/ubuntu/noble/amd64/previews/candidate-4/",
  );
});
