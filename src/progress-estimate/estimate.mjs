import checkpointData from "./checkpoints.mjs";
const BUILD_PROGRESS_CHECKPOINTS = checkpointData;

function elapsedAt(lines, checkpoints) {
  if (lines <= checkpoints[0][0]) return checkpoints[0][1];
  for (let index = 1; index < checkpoints.length; index += 1) {
    const [rightLines, rightSeconds] = checkpoints[index];
    const [leftLines, leftSeconds] = checkpoints[index - 1];
    if (lines <= rightLines && rightLines > leftLines) {
      const fraction = (lines - leftLines) / (rightLines - leftLines);
      return leftSeconds + fraction * (rightSeconds - leftSeconds);
    }
  }
  return checkpoints.at(-1)[1];
}

function estimateBuildProgress(
  logLines,
  startedAt,
  now = Date.now(),
  checkpoints = BUILD_PROGRESS_CHECKPOINTS,
) {
  const lines = Math.max(0, Number(logLines) || 0);
  const target = checkpoints.at(-1)[0];
  if (!startedAt || lines === 0) {
    return { percent: 0, etaSeconds: null, lines, target };
  }

  const expectedElapsed = elapsedAt(lines, checkpoints);
  const expectedTotal = checkpoints.at(-1)[1];
  const observedElapsed = Math.max(0, (now - startedAt) / 1000);
  const remaining = Math.max(0, expectedTotal - expectedElapsed);
  const speedFactor = expectedElapsed > 0 ? observedElapsed / expectedElapsed : 1;

  return {
    percent: Math.min(99, Math.floor((expectedElapsed / expectedTotal) * 100)),
    etaSeconds: Math.ceil(remaining * Math.max(1, speedFactor)),
    lines,
    target,
  };
}

export default estimateBuildProgress;
