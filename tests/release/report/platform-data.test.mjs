import { test, expect } from "@jest/globals";
import buildPlatformData from "../../../src/release/report/platform-data.mjs";

test("builds package and image rows with validation totals", () => {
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
    { status: "fulfilled" },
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
});

test("records failed lanes and image failures on their matching platforms", () => {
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
    { status: "failed", error: "unknown failure" },
  ]);
  expect(data.platforms.find((item) => item.id === "debian").failures).toEqual(["package failed"]);
  expect(data.platforms.find((item) => item.id === "ubuntu").failures).toEqual([
    "ubuntu: image failed",
  ]);
  expect(data.platforms.find((item) => item.id === "centos-stream").failures).toEqual([
    "lane failed",
    "other: image target failed",
    "unknown failure",
  ]);
});

test("uses package fallback values and ignores unsupported image platforms", () => {
  const data = buildPlatformData([
    {
      status: "fulfilled",
      source_commit: "short",
      build: { distribution: "debian", validation: { checks: { empty: null } } },
      images: { app: { distribution: "unsupported", container_validation: { checks: {} } } },
    },
  ]);
  expect(data.platforms.find((item) => item.id === "debian").packages[0]).toMatchObject({
    format: "PACKAGE",
    channel: "unknown",
    version: "unknown",
    commit: "short",
  });
  expect(data.validation).toEqual({ passed: 0, total: 1 });
});

test("uses checkpoint fallbacks when a fulfilled result omits build and image fields", () => {
  const data = buildPlatformData([
    {
      status: "fulfilled",
      build: { package_format: "deb", distribution: "debian", version: "15.2.0" },
      images: {
        image: {
          distribution: "debian",
          package_candidate: "checkpoint-candidate",
          base_image: "debian:12",
          version: "checkpoint-version",
          result: { image: "", version: "" },
        },
      },
    },
  ]);
  const image = data.platforms.find((platform) => platform.id === "debian").images[0];
  expect(data.versions).toContain("release 15.2.0");
  expect(image).toMatchObject({
    image: "unknown image",
    package_candidate: "checkpoint-candidate",
    base_image: "debian:12",
    version: "checkpoint-version",
    channel: "unknown",
    url: "",
  });
});

import {
  test as m_src_release_report_mjs_test,
  expect as m_src_release_report_mjs_expect,
} from "@jest/globals";
import { default as m_src_release_report_mjs_buildPlatformData } from "../../../src/release/report/platform-data.mjs";
m_src_release_report_mjs_test(
  "release report aggregates package and image lanes by platform",
  () => {
    const data = m_src_release_report_mjs_buildPlatformData([
      {
        id: "epel10-stable",
        status: "published",
        source_commit: "abcdef1234567890",
        build: {
          package_format: "rpm",
          channel: "stable",
          version: "11.2",
          source_commit: "abcdef1234567890",
        },
        package: {
          validation: {
            checks: {
              install: {
                status: "passed",
              },
            },
          },
        },
        images: {
          "centos-stream": {
            result: {
              distribution: "centos-stream",
              image: "ghcr.io/eliware/centos10-gluster:11.2",
              container_validation: {
                checks: {
                  cli_available: {
                    status: "passed",
                  },
                },
              },
            },
          },
        },
      },
    ]);
    m_src_release_report_mjs_expect(data.platforms).toEqual(
      m_src_release_report_mjs_expect.arrayContaining([
        m_src_release_report_mjs_expect.objectContaining({
          id: "centos-stream",
          packages: [
            m_src_release_report_mjs_expect.objectContaining({
              format: "RPM",
              version: "11.2",
            }),
          ],
          images: [
            m_src_release_report_mjs_expect.objectContaining({
              image: "ghcr.io/eliware/centos10-gluster:11.2",
            }),
          ],
        }),
        m_src_release_report_mjs_expect.objectContaining({
          id: "rocky",
          packages: [
            m_src_release_report_mjs_expect.objectContaining({
              format: "RPM",
              version: "11.2",
            }),
          ],
        }),
      ]),
    );
    m_src_release_report_mjs_expect(data.validation).toEqual({
      passed: 2,
      total: 2,
    });
  },
);
m_src_release_report_mjs_test(
  "release report retains successful images and records partial target failures",
  () => {
    const data = m_src_release_report_mjs_buildPlatformData([
      {
        id: "epel10-rolling",
        status: "partial",
        build: {
          package_format: "rpm",
          channel: "preview",
          version: "rolling",
        },
        images: {
          "centos-stream": {
            result: {
              distribution: "centos-stream",
              image: "centos",
              digest: "sha256:ok",
            },
          },
        },
        image_failures: [
          {
            distribution: "rocky",
            error: "EPEL metadata unavailable",
          },
        ],
      },
    ]);
    m_src_release_report_mjs_expect(data.platforms).toEqual(
      m_src_release_report_mjs_expect.arrayContaining([
        m_src_release_report_mjs_expect.objectContaining({
          id: "centos-stream",
          images: [m_src_release_report_mjs_expect.anything()],
        }),
        m_src_release_report_mjs_expect.objectContaining({
          id: "rocky",
          failures: ["rocky: EPEL metadata unavailable"],
        }),
      ]),
    );
  },
);
