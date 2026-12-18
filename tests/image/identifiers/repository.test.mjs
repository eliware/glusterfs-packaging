import { test, expect } from "@jest/globals";
import { IMAGE_REPOSITORY } from "../../../src/image/identifiers/repository.mjs";

test("defines the image repository", () => expect(IMAGE_REPOSITORY).toContain("gluster"));

import {
  expect as m_src_image_identifiers_mjs_expect,
  test as m_src_image_identifiers_mjs_test,
} from "@jest/globals";
import { default as m_src_image_identifiers_mjs_imageNames } from "../../../src/image/identifiers/image/names.mjs";
import { default as m_src_image_identifiers_mjs_rollingImageTags } from "../../../src/image/identifiers/rolling-tags.mjs";
import { default as m_src_image_identifiers_mjs_stableImageTags } from "../../../src/image/identifiers/stable-tags.mjs";
m_src_image_identifiers_mjs_test(
  "stable tags include the Gluster version and CentOS base identity",
  () => {
    const tags = m_src_image_identifiers_mjs_stableImageTags("11.2", "sha256:b7f85bb8be4c");
    m_src_image_identifiers_mjs_expect(tags.exact).toBe("11.2-cs10-b7f85bb8");
    m_src_image_identifiers_mjs_expect(tags.aliases).toEqual(["11.2", "latest"]);
  },
);
m_src_image_identifiers_mjs_test(
  "rolling tags include date, source commit, and CentOS base identity",
  () => {
    const tags = m_src_image_identifiers_mjs_rollingImageTags(
      "2026.08.15",
      "abcdef1234567890",
      "sha256:b7f85bb8",
    );
    m_src_image_identifiers_mjs_expect(tags.exact).toBe("2026.08.15-abcdef123456-cs10-b7f85bb8");
    m_src_image_identifiers_mjs_expect(m_src_image_identifiers_mjs_imageNames(tags)).toEqual([
      "ghcr.io/eliware/centos10-gluster:2026.08.15-abcdef123456-cs10-b7f85bb8",
      "ghcr.io/eliware/centos10-gluster:rolling",
    ]);
  },
);
