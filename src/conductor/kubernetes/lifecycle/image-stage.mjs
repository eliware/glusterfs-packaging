import { createHash } from "node:crypto";
import listFiles from "../../../candidate-readiness/files.mjs";
import validateImageLabels from "../../../image/labels/validate.mjs";

export default function createLifecycleImageStage({ listCandidateFiles = listFiles } = {}) {
  function getExpectedImageLabels(smokeStage, environment) {
    if (smokeStage !== "smoke-3") return {};
    let expectedLabels;
    try {
      expectedLabels = JSON.parse(environment.CONDUCTOR_SMOKE_EXPECTED_LABELS || "");
    } catch (error) {
      throw new Error("Smoke-3 expected image labels are required", { cause: error });
    }
    if (!expectedLabels || typeof expectedLabels !== "object" || Array.isArray(expectedLabels))
      throw new Error("Smoke-3 expected image labels must be an object");
    return expectedLabels;
  }

  function stageCandidateImage({ stage, image, repoDir, requestId, environment, expectedLabels }) {
    return stage({ image, repoDir, requestId, environment, expectedLabels });
  }

  async function getCandidateDigest({ repoDir, candidateDir, pinned, stage }) {
    if (stage === "smoke-3" || !repoDir) return pinned.split("@")[1];
    return `sha256:${createHash("sha256")
      .update(JSON.stringify(await listCandidateFiles(candidateDir)))
      .digest("hex")}`;
  }

  function recordImageLabelProof({ smokeValidation, pinned, expectedLabels, actualLabels }) {
    const digest = pinned.split("@")[1];
    if (!/^sha256:[a-f0-9]{64}$/.test(digest || ""))
      throw new Error("Smoke-3 staged image has no verified digest");
    validateImageLabels(actualLabels, expectedLabels);
    if (!smokeValidation.checks) smokeValidation.checks = {};
    if (typeof smokeValidation.checks !== "object" || Array.isArray(smokeValidation.checks))
      throw new Error("Smoke-3 result checks must be an object");
    const imageLabelProof = {
      status: "passed",
      digest,
      fields: Object.keys(expectedLabels),
      values: { ...expectedLabels },
    };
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

  return { getCandidateDigest, getExpectedImageLabels, recordImageLabelProof, stageCandidateImage };
}
