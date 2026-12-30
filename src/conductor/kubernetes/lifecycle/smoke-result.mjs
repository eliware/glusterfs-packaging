export default function addProof(smokeValidation, imageLabelProof) {
  if (!smokeValidation.checks) smokeValidation.checks = {};
  if (typeof smokeValidation.checks !== "object" || Array.isArray(smokeValidation.checks))
    throw new Error("Smoke-3 result checks must be an object");
  smokeValidation.checks.image_labels = imageLabelProof;
  if (!smokeValidation.smoke_job_result) {
    smokeValidation.smoke_job_result = Object.fromEntries(
      [
        "run_id",
        "lane",
        "request_id",
        "attempt",
        "distribution",
        "stage",
        "source_commit",
        "candidate_digest",
      ].map((field) => [field, smokeValidation[field]]),
    );
  }
  if (!smokeValidation.smoke_job_result.checks) smokeValidation.smoke_job_result.checks = {};
  if (
    typeof smokeValidation.smoke_job_result.checks !== "object" ||
    Array.isArray(smokeValidation.smoke_job_result.checks)
  )
    throw new Error("Smoke-3 observed checks must be an object");
  smokeValidation.smoke_job_result.checks.image_labels = imageLabelProof;
  return smokeValidation;
}
