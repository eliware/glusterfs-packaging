import { expect, jest, test } from "@jest/globals";
import removeChildren from "../../src/reset/children.mjs";

test("preserves named children", async () => {
  const remove = jest.fn();
  await removeChildren("/root", new Set(["keep"]), {
    list: async () => [{ name: "keep" }, { name: "old" }],
    remove,
  });
  expect(remove).toHaveBeenCalledTimes(1);
  expect(remove).toHaveBeenCalledWith("/root/old", { recursive: true, force: true });
});
