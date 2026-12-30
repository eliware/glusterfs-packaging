import { expect, test } from "@jest/globals";
import queue from "../../../../src/conductor/package/jobs/queue.mjs";
test("limits builds to three and frees slots after failures", async () => {
  const schedule = queue();
  let high = 0,
    count = 0;
  const results = await Promise.allSettled(
    Array.from({ length: 6 }, (_, i) =>
      schedule(async () => {
        high = Math.max(high, ++count);
        await Promise.resolve();
        count--;
        if (i === 1) throw new Error("failed");
        return i;
      }),
    ),
  );
  expect(high).toBe(3);
  expect(results[1].status).toBe("rejected");
  expect(results[4].value).toBe(4);
});
