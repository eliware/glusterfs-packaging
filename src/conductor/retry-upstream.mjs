export default async function retryUpstream({
  label,
  operation,
  attempts,
  backoffMs,
  sleep,
  random,
  log,
  notifyFailure,
}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === attempts) break;
      const delay = Math.min(60000, backoffMs * 2 ** (attempt - 1) + Math.round(random() * 1000));
      log(
        "upstream check retry",
        `${label} attempt=${attempt}/${attempts} wait=${Math.ceil(delay / 1000)}s`,
      );
      await sleep(delay);
    }
  }
  const error = new Error(
    `${label} could not be verified after ${attempts} attempts: ${lastError?.message || lastError}`,
    { cause: lastError },
  );
  await notifyFailure(`${label} failed`, error);
  throw error;
}
