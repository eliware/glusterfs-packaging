import { expect, test } from "@jest/globals";
import subject from "../../../../src/package/smoke/install/aggregate.mjs";

test("writes all results before rejecting a missing baseline", async () => {
  const targets = ["a", "b"].map((id) => ({ id, package_core: { status: "passed" } }));
  let saved;
  await expect(
    subject({
      targets,
      runTarget: async (target) => target,
      writeValidation: async ({ record }) => {
        saved = record;
      },
    }),
  ).rejects.toThrow("package core");
  expect(saved.distributions).toEqual(targets);
});
