import { expect, test } from "@jest/globals";
import imageRow from "../../../../src/release/report/platform/image.mjs";

test("formats image fields and uses checkpoint fallbacks", () => {
  expect(
    imageRow(
      {
        result: { image: "ghcr.io/eliware/gluster:19", digest: "sha256:abc" },
        package_candidate: "p1",
        base_image: "debian:12",
        version: "19",
      },
      { channel: "stable" },
    ),
  ).toEqual({
    image: "ghcr.io/eliware/gluster:19",
    digest: "sha256:abc",
    package_candidate: "p1",
    base_image: "debian:12",
    base_image_digest: "",
    version: "19",
    channel: "stable",
    url: "https://github.com/eliware/glusterfs-packaging/pkgs/container/gluster",
  });
});

test("uses empty values when image metadata is missing", () => {
  expect(imageRow({}, {})).toMatchObject({ image: "unknown image", url: "", channel: "unknown" });
});
