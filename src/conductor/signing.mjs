import { mkdir, readFile } from "node:fs/promises";

export default async function prepareSigning(environment, execute, files = { mkdir, readFile }) {
  const key = environment.RPM_SIGNING_KEY;
  if (!/^[A-F0-9]{40}$/i.test(key ?? ""))
    throw new Error("RPM_SIGNING_KEY must be a full fingerprint");
  const home = "/run/signing";
  const mounts = (await files.readFile("/proc/self/mountinfo", "utf8"))
    .split("\n")
    .map((row) => row.split(" "))
    .filter((row) => row[4] === home || row[4]?.startsWith(home + "/"));
  if (
    mounts.length !== 1 ||
    mounts[0][4] !== home ||
    mounts[0][mounts[0].indexOf("-") + 1] !== "tmpfs"
  )
    throw new Error("The signing home requires a dedicated tmpfs");
  await files.mkdir(home + "/gnupg", { mode: 0o700, recursive: true });
  environment.GNUPGHOME = home + "/gnupg";
  const options = { env: environment, sensitive: true, capture: true };
  await execute("gpg", ["--batch", "--quiet", "--import", "/run/key/private.asc"], options);
  const { stdout } = await execute(
    "gpg",
    ["--batch", "--with-colons", "--list-secret-keys"],
    options,
  );
  const fingerprints = stdout
    .split("\n")
    .filter((line) => line.startsWith("fpr:"))
    .map((line) => line.split(":")[9]);
  if (
    fingerprints[0] !== key.toUpperCase() ||
    stdout.split("\n").filter((line) => line.startsWith("sec:")).length !== 1
  )
    throw new Error("Unexpected signing key");
  environment.PROVENANCE_SIGNING_KEY = key;
  environment.RELEASE_MANIFEST_SIGNING_KEY = key;
}
