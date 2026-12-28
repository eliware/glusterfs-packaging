import path from "node:path";

export default async function loadPackageCandidateInputs({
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
  if (!hasRpm && !hasDeb) throw new Error(`candidate has no packages: ${candidateRoot}`);
  let result = {};
  try {
    result = JSON.parse(await read(path.join(candidateRoot, "result.json"), "utf8"));
  } catch {
    // Candidate results are optional when package data supplies the defaults.
  }
  return {
    rpmDir,
    debRoot,
    hasRpm,
    hasDeb,
    result,
    packageFormat: result.package_format || (hasRpm ? "rpm" : "deb"),
  };
}
