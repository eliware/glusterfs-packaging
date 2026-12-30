import { expect, test } from "@jest/globals";
import lanePassed from "../../../../src/conductor/complete/lane/passed.mjs";
test("counts complete lanes without image failures", () => {
  expect(lanePassed({ status: "rejected" })).toBe(false);
  for (const status of ["partial", "failed"])
    expect(lanePassed({ status: "fulfilled", value: { status } })).toBe(false);
  expect(lanePassed({ status: "fulfilled", value: { image_failures: [{}] } })).toBe(false);
  expect(lanePassed({ status: "fulfilled", value: { status: "published" } })).toBe(true);
});
