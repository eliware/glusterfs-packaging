export default function resolveAptSigningKey(readEnv) {
  const key = readEnv("APT_SIGNING_KEY", readEnv("RPM_SIGNING_KEY", ""));
  if (!key) throw new Error("APT_SIGNING_KEY or RPM_SIGNING_KEY is required");
  return key;
}
