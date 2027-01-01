import publishRpmCandidate from "./rpm.mjs";
export default async function publishCandidatePackages({ env, ...options }) {
  return publishRpmCandidate({ ...options, validationFile: env("VALIDATION_FILE", "") });
}
