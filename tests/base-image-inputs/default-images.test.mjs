import { test, expect } from "@jest/globals";
import { DEFAULT_BASE_IMAGES } from "../../src/base-image-inputs/default-images.mjs";

test("defines the default base image map", () =>
  expect(DEFAULT_BASE_IMAGES).toEqual({
    centos: "quay.io/centos/centos:stream10",
    rocky: "rockylinux/rockylinux:10",
    alma: "almalinux:10",
    oracle: "oraclelinux:10",
    debian: "debian:12-slim",
    ubuntu: "ubuntu:24.04",
  }));

import {
  test as m_src_base_image_inputs_mjs_test,
  expect as m_src_base_image_inputs_mjs_expect,
  jest as m_src_base_image_inputs_mjs_jest,
} from "@jest/globals";
import { default as m_src_base_image_inputs_mjs_resolveBaseImageDigests } from "../../src/base-image-inputs/resolve-digests.mjs";
m_src_base_image_inputs_mjs_test(
  "returns no digests when the public resolver receives no images",
  async () => {
    const run = m_src_base_image_inputs_mjs_jest.fn();
    await m_src_base_image_inputs_mjs_expect(
      m_src_base_image_inputs_mjs_resolveBaseImageDigests(
        {},
        {
          run,
          retryUpstream: async (_label, operation) => operation(),
          dockerAuthFile: () => "auth.json",
          isDockerHubReference: () => false,
        },
      ),
    ).resolves.toEqual({});
    m_src_base_image_inputs_mjs_expect(run).not.toHaveBeenCalled();
  },
);
