import { appendFile } from "node:fs/promises";
export default async function trace(event, fields = {}) {
  const file = process.env.CONDUCTOR_TRACE_LOG;
  if (!file) return;
  try {
    await appendFile(
      file,
      `${JSON.stringify({
        timestamp: new Date().toISOString(),
        pid: process.pid,
        event,
        ...fields,
      })}\n`,
    );
  } catch {
    // Diagnostics do not change the build result.
  }
}
