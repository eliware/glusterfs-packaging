import { test, expect } from "@jest/globals";
import { EPEL_IMAGE_TARGETS } from "../../src/lane-config/targets.mjs";

test("defines the EPEL image targets", () => expect(EPEL_IMAGE_TARGETS.length).toBeGreaterThan(0));
