import { test, expect, jest } from "@jest/globals";
import createWorkerReservations from "../../src/conductor/worker-reservations.mjs";

test("reserves one worker at a time and releases it after each build", async () => {
  let available = 1;
  let running = false;
  let firstFinished;
  const firstDone = new Promise((resolve) => {
    firstFinished = resolve;
  });
  const reserve = jest.fn(async () => {
    if (available !== 1) throw new Error("worker is busy");
    available = 0;
    return "worker-1";
  });
  const release = jest.fn(async () => {
    available = 1;
  });
  const withReservation = createWorkerReservations({ reserve, release });
  const order = [];
  await Promise.all([
    withReservation(async () => {
      running = true;
      order.push("first-start");
      await Promise.resolve();
      order.push("first-end");
      running = false;
      firstFinished();
    }),
    withReservation(async () => {
      await firstDone;
      expect(running).toBe(false);
      order.push("second-start");
    }),
  ]);
  expect(order).toEqual(["first-start", "first-end", "second-start"]);
  expect(reserve).toHaveBeenCalledTimes(2);
  expect(release).toHaveBeenCalledTimes(2);
});

test("releases a worker when a build fails", async () => {
  const release = jest.fn(async () => {});
  const withReservation = createWorkerReservations({ reserve: async () => "worker-1", release });
  await expect(
    withReservation(async () => {
      throw new Error("build failed");
    }),
  ).rejects.toThrow("build failed");
  expect(release).toHaveBeenCalledWith("worker-1");
});

test("rejects invalid capacity", () => {
  expect(() =>
    createWorkerReservations({ reserve: jest.fn(), release: jest.fn(), capacity: 0 }),
  ).toThrow("worker reservation capacity must be a positive integer");
});

test("wakes the next build after reservation acquisition fails", async () => {
  let calls = 0;
  let continueSecond;
  const secondMayStart = new Promise((resolve) => {
    continueSecond = resolve;
  });
  const withReservation = createWorkerReservations({
    reserve: async () => {
      calls += 1;
      if (calls === 1) throw new Error("reservation failed");
      return "worker-2";
    },
    release: async () => {},
  });
  const first = withReservation(async () => {});
  const second = (async () => {
    await secondMayStart;
    return withReservation(async () => "complete");
  })();
  await expect(first).rejects.toThrow("reservation failed");
  continueSecond();
  await expect(second).resolves.toBe("complete");
});
