import { test, expect } from "@jest/globals";
import hasRequiredImageFailure from "../../src/lane-config/required-failure.mjs";

test("uses required RPM image targets", () => {
  expect(hasRequiredImageFailure({ format: "rpm" }, [{ distribution: "rocky" }])).toBe(false);
  expect(hasRequiredImageFailure({ format: "rpm" }, [{ distribution: "centos-stream" }])).toBe(
    true,
  );
});

test("uses configured required targets and Debian image targets", () => {
  const lane = { format: "rpm", imageTargets: [{ distribution: "oracle", required: true }] };
  expect(hasRequiredImageFailure(lane, [{ distribution: "oracle" }])).toBe(true);
  expect(hasRequiredImageFailure({ format: "deb", distribution: "debian" }, [])).toBe(false);
  expect(
    hasRequiredImageFailure({ format: "deb", distribution: "ubuntu" }, [
      { distribution: "ubuntu" },
    ]),
  ).toBe(true);
});

test("returns false when no required image target failed", () => {
  expect(hasRequiredImageFailure({ format: "rpm" })).toBe(false);
});
