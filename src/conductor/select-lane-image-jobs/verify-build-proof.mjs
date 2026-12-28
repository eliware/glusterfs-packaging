import path from "node:path";

export default async function verifyPendingImageBuild({
  pendingResult,
  readFile,
  run,
  verifyBuildProof,
}) {
  if (pendingResult?.build?.provider !== "buildkit")
    throw new Error("pending direct image build has no supported BuildKit provider");
  if (!pendingResult.build_proof_dir || !readFile)
    throw new Error("pending image publication has no readable signed build proof");
  await verifyBuildProof({ candidateDir: pendingResult.build_proof_dir, run });
  const proof = JSON.parse(
    await readFile(path.join(pendingResult.build_proof_dir, "build-proof.json"), "utf8"),
  );
  if (JSON.stringify(proof) !== JSON.stringify(pendingResult.build))
    throw new Error("pending image build proof does not match its result");
}
