export default function manifest(output) {
  const [digest, platform, extra] = output.split(/\s+/);
  if (extra || !/^sha256:[a-f0-9]{64}$/.test(digest || ""))
    throw new Error("OCI image inspection returned an invalid SHA256 digest");
  if (platform !== "linux/amd64") throw new Error("OCI image must use the linux/amd64 platform");
  return { digest, platform };
}
