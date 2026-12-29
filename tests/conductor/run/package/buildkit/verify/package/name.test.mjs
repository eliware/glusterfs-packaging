import { expect, test } from "@jest/globals";
import isGlusterPackageName from "../../../../../../../src/conductor/run/package/buildkit/verify/package/name.mjs";

test.each(["glusterfs", "glusterfs-server", "libgfapi", "python3-gluster"])(
  "accepts supported package name %s",
  (name) => expect(isGlusterPackageName(name)).toBe(true),
);

test.each(["", undefined, "other-package", "libgfake", "libglusterfs-malware", "glusterfs-other"])(
  "rejects unsupported package name %s",
  (name) => {
    expect(isGlusterPackageName(name)).toBe(false);
  },
);
