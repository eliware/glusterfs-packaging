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
