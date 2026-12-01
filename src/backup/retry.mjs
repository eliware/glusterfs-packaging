export default async function retryBackupOperation({
  label,
  command,
  args,
  run,
  attempts,
  sleep,
  errorLog,
}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await run(command, args);
    } catch (error) {
      lastError = error;
      if (attempt === attempts) break;
      const delay = Math.min(30000, attempt * 5000);
      errorLog(
        `[repo-backup] retry ${label} attempt=${attempt}/${attempts} wait=${Math.ceil(delay / 1000)}s`,
      );
      await sleep(delay);
    }
  }
  throw lastError;
}
