import { appendFile } from "node:fs/promises";

export default function createPublicationDiagnostics({
  readEnv = () => "",
  append = appendFile,
  now = () => new Date().toISOString(),
} = {}) {
  const debugLog = readEnv("PUBLICATION_DEBUG_LOG", "");
  return async function writePublicationDiagnostic(message) {
    if (!debugLog) return;
    await append(debugLog, `[publish-package-candidate] ${now()} ${message}\n`);
  };
}
