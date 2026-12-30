import { redactText } from "@eliware/common/redact";
import { createHash } from "node:crypto";
import sanitizeBuildLog from "../../../lib/sanitize-log.mjs";
export default async function recordBuildLog({ logFile, read, write }) {
  const safeLog = redactText(sanitizeBuildLog(await read(logFile)));
  await write(logFile, safeLog);
  return createHash("sha256").update(safeLog).digest("hex");
}
