export default function countValidationChecks(validation) {
  const checks = Object.values(validation?.checks || {});
  return {
    passed: checks.filter((check) => check?.status === "passed").length,
    total: checks.length,
  };
}
