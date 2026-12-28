import path from "node:path";
import { expect, jest, test } from "@jest/globals";
import createImageBuildEnvironment from "../../../../src/conductor/run/local-image-build/environment.mjs";

function createOptions() {
  return {
    lane: {
      id: "lane-id",
      channel: "stable",
      format: "rpm",
      version: "16",
      sourceRef: "main",
      sourceCommit: "abc",
    },
    distribution: "centos",
    image: "image:16",
    baseKey: "base",
    fields: {
      packaging_commit: "packaging",
      package_candidate: "candidate",
      package_provenance: "provenance",
      rpm_repo_url: "rpm-url",
      rpm_metadata_sha256: "hash",
    },
    repoRoot: "repo",
    runId: "run",
    baseImages: { base: "base:tag" },
    baseImageDigests: { base: "sha256:digest" },
    skipPublication: false,
    env: jest.fn(() => "podman"),
    imageResultFile: "result",
    imageBuildLog: "log",
    smokeIdentity: { requestId: "1234567890124", attempt: 2 },
  };
}

test("sets RPM build values and stable image aliases", () => {
  const options = createOptions();
  const result = createImageBuildEnvironment(options);
  expect(result).toMatchObject({
    IMAGE: "image:16",
    IMAGE_ALIASES: "16",
    IMAGE_RESULT: "result",
    IMAGE_BUILD_LOG: "log",
    DOCKERFILE: path.join("repo", "containers/centos10-gluster.Dockerfile"),
    PACKAGE_FORMAT: "rpm",
    DISTRIBUTION: "centos",
    IMAGE_DISTRIBUTION: "centos",
    VERSION: "16",
    BASE_IMAGE: "base:tag",
    BASE_IMAGE_DIGEST: "sha256:digest",
    PACKAGING_COMMIT: "packaging",
    SOURCE_REF: "main",
    SOURCE_COMMIT: "abc",
    PACKAGE_CANDIDATE: "candidate",
    PACKAGE_PROVENANCE: "provenance",
    RPM_REPO_URL: "rpm-url",
    RPM_METADATA_SHA256: "hash",
    CONTAINER_RUNTIME: "podman",
    PUBLISH_IMAGE: "1",
    CONDUCTOR_RUN_ID: "run",
    CONDUCTOR_SMOKE_REQUEST_ID: "1234567890124",
    CONDUCTOR_SMOKE_ATTEMPT: "2",
    CONDUCTOR_SMOKE_STAGE: "smoke-3",
    CONDUCTOR_SMOKE_LANE: "lane-id",
    CONDUCTOR_SMOKE_DISTRIBUTION: "centos",
    CONDUCTOR_SOURCE_REVISION: "abc",
    CONDUCTOR_SMOKE_EXPECTED_LABELS: expect.stringContaining(
      '"org.opencontainers.image.revision":"packaging"',
    ),
  });
  expect(options.env).toHaveBeenCalledWith("CONTAINER_RUNTIME", "docker");
});

test("selects the DEB or Oracle Dockerfile and disables publication", () => {
  const options = createOptions();
  options.lane = { ...options.lane, channel: "preview", format: "deb" };
  options.distribution = "debian";
  options.fields.rpm_repo_url = undefined;
  options.fields.rpm_metadata_sha256 = undefined;
  options.skipPublication = true;
  expect(createImageBuildEnvironment(options)).toMatchObject({
    DOCKERFILE: path.join("repo", "containers/debian12-gluster.Dockerfile"),
    IMAGE_ALIASES: "",
    PUBLISH_IMAGE: "0",
    PACKAGE_REPOSITORY_ROOT: "",
    PACKAGE_SIGNING_KEY_ROOT: "",
    DEB_REPO_URL: "",
    RPM_REPO_URL: "",
    RPM_METADATA_SHA256: "",
  });
  options.distribution = "oracle";
  expect(createImageBuildEnvironment(options).DOCKERFILE).toBe(
    path.join("repo", "containers/oracle10-gluster.Dockerfile"),
  );
});
