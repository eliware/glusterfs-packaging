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
      (job.status?.failed || 0) > 0 ||
      job.status?.conditions?.some((item) => item.type === "Failed")
    )
      throw new Error("smoke Job failed");
    await sleep(2_000, signal);
  }
  throw new Error("smoke Job timed out");
}
