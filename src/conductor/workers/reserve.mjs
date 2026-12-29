import sleepOrAbort from "../kubernetes/sleep-or-abort.mjs";

const isHeld = (error) =>
  String(error?.message || "").includes("is held by another conductor") ||
  String(error?.message || "").includes("excludes a worker");
const isExcluded = (error) => String(error?.message).includes("excludes a worker");

export default async function reserveBuildWorker({
  lane,
  workers,
  request,
  acquireLease,
  createReservationId,
  conductorLease,
  signal,
  sleep = sleepOrAbort,
}) {
  if (!Array.isArray(workers) || workers.length === 0)
    throw new Error("build worker reservation requires configured workers");
  if (!lane) throw new Error("build worker reservation requires a lane");
  const maximumAttempts = Math.max(...workers.map(({ maxAttempts }) => maxAttempts));
  const retryDelayMs = Math.max(...workers.map(({ retryDelayMs: delay }) => delay));
  const conflicts = [];
  for (let attempt = 1; attempt <= maximumAttempts; attempt += 1) {
    if (signal?.aborted) throw signal.reason;
    for (const worker of workers) {
      if (attempt > worker.maxAttempts) continue;
      const identity = createReservationId();
      if (!/^\d+$/.test(identity))
        throw new Error("BuildKit worker holder identity must be a decimal string");
      let lease;
      try {
        lease = await acquireLease({
          request,
          namespace: worker.namespace,
          name: worker.leaseName,
          identity,
          durationSeconds: worker.leaseDurationSeconds,
          renewEveryMs: worker.renewEveryMs,
          controller: new AbortController(),
          sharedWorkerLease: true,
        });
        if (signal?.aborted) throw signal.reason;
        await conductorLease?.verify?.();
        await lease.verify();
      } catch (error) {
        if (lease) {
          try {
            await lease.release();
          } catch (releaseError) {
            throw new AggregateError(
              [error, releaseError],
              `BuildKit worker ${worker.id} reservation cleanup failed`,
            );
          }
        }
        if (signal?.aborted) throw error;
        if (isHeld(error)) {
          if (isExcluded(error)) conflicts.push(error.message);
          continue;
        }
        throw new Error(`BuildKit worker ${worker.id} reservation failed for lane ${lane}`, {
          cause: error,
        });
      }
      const combinedSignal = signal ? AbortSignal.any([signal, lease.signal]) : lease.signal;
      let released = false;
      return {
        ...worker,
        identity,
        signal: combinedSignal,
        verify: async () => {
          if (combinedSignal.aborted) throw combinedSignal.reason;
          await conductorLease?.verify?.();
          await lease.verify();
        },
        release: async () => {
          if (released) return;
          released = true;
          await lease.release();
        },
        exclude: async (reason) => {
          if (released) throw new Error(`BuildKit worker ${worker.id} reservation is released`);
          released = true;
          return lease.exclude(reason);
        },
        abandon: () => lease.abandon(),
      };
    }
    if (attempt < maximumAttempts) await sleep(retryDelayMs, signal);
  }
  const blocked = `lane ${lane} blocked after ${maximumAttempts} worker reservation attempts: ${workers.map(({ id }) => id).join(", ")}`;
  throw new Error(
    conflicts.length ? `${blocked}; worker conflicts: ${conflicts.join("; ")}` : blocked,
  );
}
