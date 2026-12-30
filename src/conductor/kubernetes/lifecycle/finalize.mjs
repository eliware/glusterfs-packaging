import recordImageLabelProof from "./label-proof.mjs";
export default function finalize({ result, smokeStage, pinned, expectedLabels, actualLabels }) {
  const smokeValidation = result.validation?.validation || result.validation;
  const checks = Object.values(smokeValidation?.checks || {});
  if (checks.some((check) => check?.status === "failed"))
    throw new Error("smoke Job returned failed validation checks");
  if (smokeStage === "smoke-3")
    recordImageLabelProof({ smokeValidation, pinned, expectedLabels, actualLabels });
  return { code: 0, stdout: result.output, stderr: "", validation: smokeValidation };
}
