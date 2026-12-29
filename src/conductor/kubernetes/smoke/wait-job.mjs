import sleepOrAbort from "../sleep-or-abort.mjs";

export default async function waitForSmokeJob({
  request,
  jobUrl,
  signal,
  sleep = sleepOrAbort,
  timeoutMs = 2_400_000,
  now = Date.now,
}) {
  const started = now();
  while (now() - started < timeoutMs) {
    if (signal?.aborted) throw signal.reason || new Error("smoke Job was cancelled");
    const job = await request(jobUrl, { signal });
    if ((job.status?.succeeded || 0) > 0) return job;
    if (
      job.status?.conditions?.some((item) => item.type === "Failed" && item.status === "True") &&
      !job.status.active &&
      !job.status.terminating
    )
      throw Object.assign(new Error("smoke Job failed"), { terminalSmokeFailure: true });
    await sleep(2_000, signal);
  }
  throw new Error("smoke Job timed out");
}
