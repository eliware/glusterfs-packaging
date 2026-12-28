const privateKey = /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g;
const credentialUrl = /([a-z][a-z0-9+.-]*:\/\/)[^\s/@:]+:[^\s/@]+@/gi;
const credentialField =
  /\b(authorization|password|passwd|token|secret|webhook)(\s*[:=]\s*)(?:bearer\s+)?([^\s,;]+)/gi;
const queryCredential = /([?&](?:access_token|api_key|key|password|secret|token)=)[^&#\s]+/gi;

export default function sanitizeBuildLog(log) {
  return Buffer.from(log)
    .toString("utf8")
    .replace(privateKey, "[REDACTED PRIVATE KEY]")
    .replace(credentialUrl, "$1[REDACTED]@")
    .replace(credentialField, "$1$2[REDACTED]")
    .replace(queryCredential, "$1[REDACTED]");
}
