export default async function loadImageBuildIdentity({
  file,
  runId,
  lane,
  distribution,
  createRequestId,
  exists,
  readFile,
  writeFile,
  beforeRetry = async () => true,
}) {
  let requestId;
  let attempt;
  if (await exists(file)) {
    const previous = JSON.parse(await readFile(file, "utf8"));
    if (
      previous.run_id !== runId ||
      previous.lane !== lane ||
      previous.distribution !== distribution ||
      !/^\d+$/.test(previous.request_id || "") ||
      !Number.isSafeInteger(previous.attempt) ||
      previous.attempt < 1
    )
      throw new Error("persisted image request identity is invalid or belongs to another target");
    if (!(await beforeRetry(previous)))
      throw new Error("previous image build attempt needs recovery");
    requestId = previous.request_id;
    attempt = previous.attempt + 1;
  } else {
    requestId = createRequestId();
    attempt = 1;
  }
  if (!/^\d+$/.test(requestId || "")) throw new Error("image request ID must be decimal");
  await writeFile(
    file,
    `${JSON.stringify({ run_id: runId, lane, distribution, request_id: requestId, attempt })}\n`,
  );
  return { requestId, attempt };
}
