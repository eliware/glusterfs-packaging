import { test, expect } from "@jest/globals";
import { default as imageReference } from "../../../../src/image/identifiers/image/reference.mjs";

test("formats an immutable image reference from its tag", () =>
  expect(imageReference("v27.0.0")).toBe("ghcr.io/eliware/centos10-gluster:v27.0.0"));
