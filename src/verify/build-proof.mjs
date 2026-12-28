import path from "node:path";

export default async function verifyBuildProof({ candidateDir, run }) {
  const proofPath = path.join(candidateDir, "build-proof.json");
  const signaturePath = `${proofPath}.asc`;
  await run("gpg", ["--batch", "--verify", signaturePath, proofPath], { sensitive: true });
  return true;
}
