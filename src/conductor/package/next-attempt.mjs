export default function nextAttempt(lane, checkpoint) {
  let highest = 0;
  function include(attempt) {
    if (!Number.isSafeInteger(attempt) || attempt < 1 || attempt === Number.MAX_SAFE_INTEGER)
      throw new Error("Invalid previous package attempt");
    highest = Math.max(highest, attempt);
  }
  for (const failure of checkpoint.package_failures ?? []) {
    if (failure.lane_id === lane.id && failure.source_commit === lane.sourceCommit)
      include(failure.attempt);
  }
  const published = checkpoint.package;
  if (published?.source_commit === lane.sourceCommit && published.build?.attempt !== undefined)
    include(published.build.attempt);
  return highest + 1;
}
