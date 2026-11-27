import { test, expect } from "@jest/globals";
import { DEFAULT_BASE_IMAGES } from "../../src/base-image-inputs/default-images.mjs";

test("defines the default base image map", () =>
  expect(DEFAULT_BASE_IMAGES.ubuntu).toBe("ubuntu:24.04"));
