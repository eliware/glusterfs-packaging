import { test, expect } from "@jest/globals";
import method from "../../../src/package/validation/complete.mjs";
import { default as packageSmoke2Complete } from "../../../src/package/validation/complete.mjs";

test("exports smoke completion through the validation module", () =>
  expect(packageSmoke2Complete).toBe(method));

import { default as targets } from "../../../src/package/validation/targets.mjs";
import { default as complete } from "../../../src/package/validation/complete.mjs";
import { PACKAGE_CHECKS } from "../../../src/validation-schema/checks.mjs";
const passed = (id) => ({
  target_os: id,
  validation: {
    checks: Object.fromEntries(
      PACKAGE_CHECKS.map((check) => [
        check,
        {
          status: "passed",
        },
      ]),
    ),
    distributions: [
      {
        id,
        package_core: {
          status: "passed",
        },
      },
    ],
  },
});
test("RPM smoke-2 requires all four EL10 targets", () => {
  const lane = {
    format: "rpm",
  };
  expect(targets(lane)).toHaveLength(4);
  expect(
    complete(
      {
        smoke2: [passed("centos-stream-10")],
      },
      lane,
    ),
  ).toBe(false);
  expect(
    complete(
      {
        smoke2: targets(lane).map(passed),
      },
      lane,
    ),
  ).toBe(true);
});
