export default function completionResult(
  { failed, partial, finalizationFailed },
  target = process,
) {
  if (failed || finalizationFailed) target.exitCode = 1;
  const successful = !failed && !partial && !finalizationFailed;
  return { successful, publicationReady: successful };
}
