import signRpmArtifacts from "./repository/artifacts.mjs";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { writeFile } from "node:fs/promises";
import { default as env } from "../lib/env.mjs";
import { default as exists } from "../lib/exists.mjs";
import { repoRoot } from "../lib/values.mjs";
import { default as run } from "../lib/run.mjs";
import { default as runInteractive } from "../lib/run-interactive.mjs";
import writeCandidateManifest from "../candidate-readiness/write.mjs";

export default async function signPackageCandidate({ candidateRoot, packageDir, format }) {
  if (format !== "rpm") throw new Error("unsupported package format: " + format);
  const marker = path.join(candidateRoot, ".packages-signed");
  if (await exists(marker)) return false;
  const signingKey = env("RPM_SIGNING_KEY", "");
  if (!signingKey) throw new Error("a package signing key is required");
  const publicKey = (await run("gpg", ["--armor", "--export", signingKey], { capture: true }))
    .stdout;
  if (!publicKey.trim()) throw new Error("could not export package signing key");
  const keyFile = path.join(packageDir, "RPM-GPG-KEY-ELIWARE-GLUSTER");
  await writeFile(keyFile, publicKey);
  await runInteractive("rpm", [
    ...(process.env.GNUPGHOME === "/run/signing/gnupg" ? ["--dbpath", "/run/signing/rpmdb"] : []),
    "--import",
    keyFile,
  ]);
  if (packageDir === candidateRoot)
    await signRpmArtifacts({
      versionDir: packageDir,
      key: signingKey,
      passphrase: env("RPM_SIGNING_PASSPHRASE_FILE", ""),
      signingEnv: process.env,
      list: readdir,
      execute: run,
      executeInteractive: runInteractive,
      write: writeFile,
    });
  else
    await runInteractive("node", [
      path.join(repoRoot, "bin/sign-repository.mjs"),
      packageDir,
      path.join(candidateRoot, "rpm-stable"),
    ]);
  await writeCandidateManifest({ candidateDir: candidateRoot, packageDir });
  await writeFile(marker, `${format}\n`);
  return true;
}
