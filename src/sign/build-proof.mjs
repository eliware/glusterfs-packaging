import path from "node:path";

const proofFileName = "build-proof.json";

function keyFor(format, env) {
  const configured = env("PROVENANCE_SIGNING_KEY", "");
  const fallback = format === "deb" ? env("APT_SIGNING_KEY", "") : env("RPM_SIGNING_KEY", "");
  const key = configured || fallback;
  if (!key) throw new Error("a provenance signing key is required for direct build proof");
  return key;
}

export default async function signBuildProof({ candidateDir, proof, format, env, run, writeFile }) {
  if (!candidateDir || !proof || !["buildkit", "kubernetes"].includes(proof.provider))
    throw new Error("direct BuildKit proof is required for signing");
  const proofPath = path.join(candidateDir, proofFileName);
  const signaturePath = `${proofPath}.asc`;
  await writeFile(proofPath, `${JSON.stringify(proof, null, 2)}\n`);
  const args = ["--batch", "--yes", "--pinentry-mode", "loopback"];
  const passphraseFile = env("PROVENANCE_PASSPHRASE_FILE", "");
  if (passphraseFile) args.push("--passphrase-file", passphraseFile);
  args.push(
    "--local-user",
    keyFor(format, env),
    "--output",
    signaturePath,
    "--detach-sign",
    proofPath,
  );
  await run("gpg", args, { sensitive: true });
  return { proofPath, signaturePath };
}
