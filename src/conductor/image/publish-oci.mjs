import inspectOciImage from "./inspect-oci.mjs";

export default async function publishOciImage({
  source,
  destination,
  authFile,
  expectedLabels,
  run,
}) {
  if (!authFile) throw new Error("Skopeo auth file is required for image publication");
  const sourceImage = await inspectOciImage({ image: source, expectedLabels, run });
  let copyError;
  try {
    await run(
      "skopeo",
      ["copy", "--all", "--dest-authfile", authFile, source, `docker://${destination}`],
      { capture: true },
    );
  } catch (error) {
    copyError = error;
  }
  let published;
  try {
    published = await inspectOciImage({
      image: `docker://${destination}`,
      authFile,
      expectedLabels,
      run,
    });
  } catch (inspectError) {
    if (copyError)
      throw new AggregateError(
        [copyError, inspectError],
        "image publication could not be reconciled: " +
          copyError.message +
          " " +
          inspectError.message,
      );
    throw inspectError;
  }
  if (published.digest !== sourceImage.digest || published.platform !== sourceImage.platform) {
    const mismatch = new Error("published image does not match its OCI export");
    if (copyError)
      throw new AggregateError(
        [copyError, mismatch],
        "image publication result is uncertain: " + copyError.message,
      );
    throw mismatch;
  }
  return published.digest;
}
