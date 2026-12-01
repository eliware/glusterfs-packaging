import { test, expect } from "@jest/globals";
import packagePublicationRelativePath from "../../../src/publication/paths/package-relative.mjs";

test("builds stable and preview RPM publication paths", () => {
  expect(packagePublicationRelativePath({ packageFormat: "rpm", distribution: "epel10" })).toBe(
    "el10/x86_64/stable",
  );
  expect(
    packagePublicationRelativePath({
      packageFormat: "rpm",
      distribution: "epel10",
      channel: "preview",
      candidate: "epel10-rolling-2026.11.27-abcdef",
    }),
  ).toBe("el10/x86_64/previews/epel10-rolling-2026.11.27-abcdef");
  expect(
    packagePublicationRelativePath({
      packageFormat: "rpm",
      distribution: "epel10",
      channel: "preview",
      candidate: "rolling-abc",
    }),
  ).toBe("el10/x86_64/previews/rolling-abc");
});

test("builds Debian publication paths and validates required values", () => {
  expect(
    packagePublicationRelativePath({
      packageFormat: "deb",
      distribution: "debian",
      suite: "bookworm",
    }),
  ).toBe("debian/bookworm/amd64/stable");
  expect(
    packagePublicationRelativePath({
      packageFormat: "deb",
      distribution: "ubuntu",
      suite: "noble",
      channel: "preview",
      candidate: "ubuntu-preview-1",
    }),
  ).toBe("ubuntu/noble/amd64/previews/ubuntu-preview-1");
  expect(
    packagePublicationRelativePath({
      packageFormat: "deb",
      distribution: "debian",
      suite: "bookworm",
      channel: "preview",
      candidate: "rolling-abc",
    }),
  ).toBe("debian/bookworm/amd64/previews/rolling-abc");
  expect(
    packagePublicationRelativePath({
      packageFormat: "deb",
      distribution: "ubuntu",
      suite: "noble",
      channel: "preview",
      candidate: "rolling-abc",
    }),
  ).toBe("ubuntu/noble/amd64/previews/rolling-abc");
  expect(() => packagePublicationRelativePath({ distribution: "debian" })).toThrow(
    "package format is required",
  );
  expect(() => packagePublicationRelativePath({ packageFormat: "deb" })).toThrow(
    "package distribution is required",
  );
  expect(() =>
    packagePublicationRelativePath({
      packageFormat: "deb",
      distribution: "debian",
      channel: "preview",
    }),
  ).toThrow("preview candidate is required");
});

test("rejects unsupported package publication combinations", () => {
  expect(() =>
    packagePublicationRelativePath({ packageFormat: "deb", distribution: "debian" }),
  ).toThrow("unsupported package publication: deb/debian");
  expect(() =>
    packagePublicationRelativePath({ packageFormat: "zip", distribution: "debian" }),
  ).toThrow("unsupported package publication: zip/debian");
});
