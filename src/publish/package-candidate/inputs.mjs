import path from "node:path";

export default async function loadPackageCandidateInputs({
  prepared,
  mode,
  candidate,
  candidateRoot,
  has,
  read,
}) {
  if (!mode || !candidate || !candidateRoot)
    throw new Error("usage: publish-package-candidate.mjs stable|preview ID CANDIDATE_DIR");
  const rpmDir = path.join(candidateRoot, "rpm");
  const debRoot = path.join(candidateRoot, "deb");
  const hasRpm = await has(rpmDir);
  const hasDeb = await has(debRoot);

  let result = {};
  try {
    result = JSON.parse(await read(path.join(candidateRoot, "result.json"), "utf8"));
  } catch {
    // Candidate results are optional when package data supplies the defaults.
  }
  if (
    !prepared &&
    (process.env.PACKAGE_PROOF_HASH ||
      result.build ||
      (await has(path.join(candidateRoot, "build-proof.json"))) ||
      (await has(path.join(candidateRoot, "bundle.json"))))
  ) {
    if (hasRpm || hasDeb) throw new Error("Ambiguous package layout");
    return { direct: true };
  }
  if (!hasRpm && !hasDeb) throw new Error("candidate has no packages: " + candidateRoot);
  return {
    rpmDir,
    debRoot,
    hasRpm,
    hasDeb,
    result,
    packageFormat: result.package_format || (hasRpm ? "rpm" : "deb"),
  };
}
