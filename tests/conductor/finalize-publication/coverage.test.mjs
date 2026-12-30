import { expect, test } from "@jest/globals";
import subject from "../../../src/conductor/finalize-publication/coverage.mjs";

test("rejects a manifest from another generation before walking files", async () => {
  await expect(
    subject({
      publicationRoot: "/repo",
      generation: "current",
      read: async () => '{"generation":"old"}',
    }),
  ).rejects.toThrow("generation changed");
});
