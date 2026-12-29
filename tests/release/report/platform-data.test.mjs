import { test, expect } from "@jest/globals";
import buildPlatformData from "../../../src/release/report/platform-data.mjs";

test("combines package and image summaries with release metadata", () => {
  const data = buildPlatformData([
    {
      id: "epel10-stable",
      status: "published",
      build: {
        package_format: "rpm",
        channel: "stable",
        version: "15.2.0",
        source_commit: "12345678901234567890",
        validation: { checks: { build: { status: "passed" }, sign: { status: "failed" } } },
      },
      package: { provenance: "/provenance.json" },
      images: {
        app: {
          distribution: "ubuntu",
          result: {
            image: "ghcr.io/eliware/glusterfs:15.2.0",
            digest: "sha256:abc",
            container_validation: { checks: { smoke: { status: "passed" } } },
          },
        },
      },
    },
  ]);
  expect(data.platforms).toHaveLength(5);
  expect(data.platforms[0].packages[0]).toMatchObject({
    format: "RPM",
    provenance: "/provenance.json",
  });
  expect(data.platforms.find((item) => item.id === "ubuntu").images[0].url).toContain("/glusterfs");
  expect(data.validation).toEqual({ passed: 2, total: 3 });
  expect(data.versions).toEqual(["stable 15.2.0"]);
  expect(data.commits).toEqual(["123456789012"]);
  expect(data).toMatchObject({
    successful: 1,
    partial: 0,
    failed: false,
    packageCount: 1,
    images: 1,
    status: "✓ PASSED · VALIDATION",
    statusColor: "#55d68a",
    reportStatus: "certified",
  });
});

test("combines failed lane and image target details", () => {
  const data = buildPlatformData([
    { id: "debian-rolling", status: "rejected", error: "package failed" },
    { id: "epel10-rolling", status: "failed" },
    {
      id: "ubuntu-stable",
      status: "partial",
      build: { package_format: "deb", distribution: "ubuntu", validation: { checks: {} } },
      image_failures: [
        { distribution: "ubuntu", error: "image failed" },
        { distribution: "other" },
      ],
    },
  ]);
  expect(data.platforms.find((item) => item.id === "debian").failures).toEqual(["package failed"]);
  expect(data.platforms.find((item) => item.id === "ubuntu").failures).toEqual([
    "ubuntu: image failed",
  ]);
  expect(data.platforms.find((item) => item.id === "centos-stream").failures).toEqual([
    "lane failed",
    "other: image target failed",
  ]);
  expect(data).toMatchObject({
    successful: 0,
    partial: 1,
    failed: true,
    packageCount: 0,
    images: 0,
    status: "✕ VALIDATION FAILED",
    statusColor: "#ef6b73",
    reportStatus: "attention",
  });
});

test("uses the lane source commit when package metadata has none", () => {
  const data = buildPlatformData([
    {
      status: "fulfilled",
      source_commit: "fedcba9876543210",
      build: { distribution: "debian", version: "15.2.0" },
    },
  ]);
  expect(data.commits).toEqual(["fedcba987654"]);
  expect(data.versions).toEqual(["release 15.2.0"]);
});

test("does not count fulfilled partial lanes as successful", () => {
  const data = buildPlatformData([
    { status: "fulfilled", value: { status: "partial", image_failures: [] } },
  ]);
  expect(data).toMatchObject({ successful: 0, partial: 1, failed: false });
});

test("includes publication validation failure in report status", () => {
  expect(buildPlatformData([], true)).toMatchObject({
    failed: true,
    status: "✕ VALIDATION FAILED",
    statusColor: "#ef6b73",
    reportStatus: "attention",
  });
});
