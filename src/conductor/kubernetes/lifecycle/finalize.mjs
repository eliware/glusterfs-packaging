export default function finalize({ result }) {
  const smokeValidation = result.validation?.validation || result.validation;
  const checks = Object.values(smokeValidation?.checks || {});
  if (checks.some((check) => check?.status === "failed"))
    throw new Error("smoke Job returned failed validation checks");

  return { code: 0, stdout: result.output, stderr: "", validation: smokeValidation };
}
