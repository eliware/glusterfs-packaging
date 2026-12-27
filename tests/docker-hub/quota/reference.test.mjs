import { expect, test } from "@jest/globals";
import isDockerHubReference from "../../../src/docker-hub/quota/reference.mjs";

test.each(["almalinux:10", "docker.io/library/alpine:latest", "index.docker.io/alpine:latest"])(
  "recognizes Docker Hub reference %s",
  (reference) => expect(isDockerHubReference(reference)).toBe(true),
);

test.each(["quay.io/almalinux:10", "ghcr.io/example/image:latest"])(
  "rejects non-Docker Hub reference %s",
  (reference) => expect(isDockerHubReference(reference)).toBe(false),
);
