import { expect, jest, test } from "@jest/globals";
import reserveBuildWorker from "../../../src/conductor/workers/reserve.mjs";

const worker = (id, overrides = {}) => ({
  id,
  namespace: "packaging",
  leaseName: id,
  leaseDurationSeconds: 90,
  renewEveryMs: 30_000,
  maxAttempts: 2,
  retryDelayMs: 25,
  endpoint: `tcp://${id}.example.org:1234`,
  ...overrides,
});
const lease = () => ({
  signal: new AbortController().signal,
  verify: jest.fn(async () => {}),
  release: jest.fn(async () => {}),
  exclude: jest.fn(async () => {}),
  abandon: jest.fn(),
});
const request = jest.fn();
const createReservationId = () => "1234567890124";

test("reserves an available shared worker and verifies both Leases", async () => {
  const workerLease = lease();
  const conductorLease = { verify: jest.fn(async () => {}) };
  const controller = new AbortController();
  const acquireLease = jest
    .fn()
    .mockRejectedValueOnce(new Error("Kubernetes Lease a is held by another conductor"))
    .mockResolvedValueOnce(workerLease);
  const reservation = await reserveBuildWorker({
    lane: "debian-stable",
    workers: [worker("a"), worker("b")],
    request,
    acquireLease,
    createReservationId,
    conductorLease,
    signal: controller.signal,
  });
  expect(reservation).toMatchObject({ id: "b", identity: "1234567890124" });
  expect(acquireLease).toHaveBeenNthCalledWith(
    2,
    expect.objectContaining({
      request,
      namespace: "packaging",
      name: "b",
      identity: "1234567890124",
    }),
  );
  await reservation.verify();
  expect(conductorLease.verify).toHaveBeenCalledTimes(2);
  expect(workerLease.verify).toHaveBeenCalledTimes(2);
  await reservation.release();
  await reservation.release();
  expect(workerLease.release).toHaveBeenCalledTimes(1);
  reservation.abandon();
  expect(workerLease.abandon).toHaveBeenCalledTimes(1);
  const withoutParentSignal = lease();
  const localReservation = await reserveBuildWorker({
    lane: "rpm-stable",
    workers: [worker("local")],
    request,
    acquireLease: jest.fn(async () => withoutParentSignal),
    createReservationId,
  });
  expect(localReservation.signal).toBe(withoutParentSignal.signal);
  await localReservation.release();
});

test("queues active workers beyond the retry limit and stops at the deadline", async () => {
  let time = 0;
  const busy = () => {
    throw Object.assign(new Error("is held by another conductor"), { renewTime: String(time) });
  };
  const input = {
    lane: "debian-stable",
    workers: [worker("a"), worker("b")],
    request,
    createReservationId,
    now: () => time,
    sleep: async () => {
      time += 1000000;
    },
  };
  const order = [];
  await reserveBuildWorker({
    ...input,
    acquireLease: async ({ name }) => {
      order.push(name);
      if (time < 2000000) busy();
      return lease();
    },
  });
  expect(order).toEqual(["a", "b", "a", "b", "a"]);
  await expect(reserveBuildWorker({ ...input, acquireLease: busy })).rejects.toThrow("blocked");
});
test("retries busy workers within each configured limit and reports the blocked lane", async () => {
  const acquireLease = jest.fn(async () => {
    throw new Error("Kubernetes Lease a is held by another conductor");
  });
  const sleep = jest.fn(async () => {});
  await expect(
    reserveBuildWorker({
      lane: "ubuntu-stable",
      workers: [
        worker("a", { maxAttempts: 1, retryDelayMs: 11 }),
        worker("b", { maxAttempts: 2, retryDelayMs: 37 }),
      ],
      request,
      acquireLease,
      createReservationId,
      sleep,
    }),
  ).rejects.toThrow("lane ubuntu-stable blocked after 2 worker reservation attempts: a");
  expect(acquireLease).toHaveBeenCalledTimes(3);
  expect(sleep).toHaveBeenCalledTimes(1);
  expect(sleep).toHaveBeenCalledWith(37, undefined);
});

test("skips excluded workers and reports the blocked lane", async () => {
  const acquireLease = jest.fn(async () => {
    throw new Error("Kubernetes Lease a excludes a worker after uncertain termination");
  });
  await expect(
    reserveBuildWorker({
      lane: "rpm-stable",
      workers: [worker("a", { maxAttempts: 1 })],
      request,
      acquireLease,
      createReservationId,
    }),
  ).rejects.toThrow("lane rpm-stable blocked after 1 worker reservation attempts: a");
});

test("rejects missing inputs, non-Snowflake holders, and cancelled reservation requests", async () => {
  await expect(reserveBuildWorker({ workers: [], lane: "rpm" })).rejects.toThrow(
    "requires configured workers",
  );
  await expect(reserveBuildWorker({ workers: [worker("a")], lane: "" })).rejects.toThrow(
    "requires a lane",
  );
  await expect(
    reserveBuildWorker({
      lane: "rpm",
      workers: [worker("a")],
      request,
      acquireLease: jest.fn(),
      createReservationId: () => "uuid",
    }),
  ).rejects.toThrow("decimal string");
  const controller = new AbortController();
  controller.abort(new Error("conductor Lease lost"));
  await expect(
    reserveBuildWorker({
      lane: "rpm",
      workers: [worker("a")],
      request,
      acquireLease: jest.fn(),
      createReservationId,
      signal: controller.signal,
    }),
  ).rejects.toThrow("conductor Lease lost");
});

test("cleans up a Lease when verification fails and reports unexpected reservation errors", async () => {
  const workerLease = lease();
  workerLease.verify.mockRejectedValueOnce(new Error("ownership changed"));
  await expect(
    reserveBuildWorker({
      lane: "rpm-stable",
      workers: [worker("a")],
      request,
      acquireLease: jest.fn(async () => workerLease),
      createReservationId,
    }),
  ).rejects.toThrow("reservation failed for lane rpm-stable");
  expect(workerLease.release).toHaveBeenCalledTimes(1);
  await expect(
    reserveBuildWorker({
      lane: "rpm-stable",
      workers: [worker("a")],
      request,
      acquireLease: jest.fn(async () => {
        throw new Error("certificate denied");
      }),
      createReservationId,
    }),
  ).rejects.toThrow("reservation failed for lane rpm-stable");
  await expect(
    reserveBuildWorker({
      lane: "rpm-stable",
      workers: [worker("a")],
      request,
      acquireLease: jest.fn(async () => {
        throw {};
      }),
      createReservationId,
    }),
  ).rejects.toThrow("reservation failed for lane rpm-stable");
});

test("reports cleanup failure when a failed Lease cannot be released", async () => {
  const workerLease = lease();
  workerLease.verify.mockRejectedValueOnce(new Error("ownership changed"));
  workerLease.release.mockRejectedValueOnce(new Error("release failed"));
  await expect(
    reserveBuildWorker({
      lane: "rpm-stable",
      workers: [worker("a")],
      request,
      acquireLease: jest.fn(async () => workerLease),
      createReservationId,
    }),
  ).rejects.toThrow("reservation cleanup failed");
});

test("excludes a reserved worker and prevents repeated cleanup", async () => {
  const workerLease = lease();
  const reservation = await reserveBuildWorker({
    lane: "rpm-stable",
    workers: [worker("a")],
    request,
    acquireLease: jest.fn(async () => workerLease),
    createReservationId,
  });
  await reservation.exclude("uncertain remote termination");
  expect(workerLease.exclude).toHaveBeenCalledWith("uncertain remote termination");
  await expect(reservation.exclude("again")).rejects.toThrow("reservation is released");
});

test("releases a worker when cancellation arrives during acquisition and rejects a late verify", async () => {
  const parentController = new AbortController();
  const workerLease = lease();
  await expect(
    reserveBuildWorker({
      lane: "rpm-stable",
      workers: [worker("a")],
      request,
      acquireLease: jest.fn(async () => {
        parentController.abort(new Error("conductor Lease lost"));
        return workerLease;
      }),
      createReservationId,
      signal: parentController.signal,
    }),
  ).rejects.toThrow("conductor Lease lost");
  expect(workerLease.release).toHaveBeenCalledTimes(1);

  const stopped = new AbortController();
  stopped.abort(new Error("worker Lease lost"));
  const stoppedLease = { ...lease(), signal: stopped.signal };
  const reservation = await reserveBuildWorker({
    lane: "rpm-stable",
    workers: [worker("b")],
    request,
    acquireLease: jest.fn(async () => stoppedLease),
    createReservationId,
  });
  await expect(reservation.verify()).rejects.toThrow("worker Lease lost");
  await reservation.release();
});

test("cancels a queued reservation before the next round", async () => {
  const controller = new AbortController();
  const acquireLease = jest.fn(async () => {
    throw new Error("is held by another conductor");
  });
  await expect(
    reserveBuildWorker({
      lane: "debian-rolling",
      workers: [worker("a"), worker("b")],
      request,
      acquireLease,
      createReservationId,
      signal: controller.signal,
      sleep: async (_, signal) => {
        controller.abort(new Error("cancelled"));
        signal.throwIfAborted();
      },
    }),
  ).rejects.toThrow("cancelled");
  expect(acquireLease).toHaveBeenCalledTimes(2);
});
