export default async function resolveRpmSmokeTargets({ matrixFile, selectedId, readFile }) {
  const matrix = JSON.parse(await readFile(matrixFile, "utf8"));
  const targets = selectedId ? matrix.filter((target) => target.id === selectedId) : matrix;
  if (targets.length === 0) throw new Error(`unknown smoke-test target: ${selectedId}`);
  return targets;
}
