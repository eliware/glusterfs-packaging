export default async function notifyImageCheckpoint({
  lane,
  distribution,
  resultImage,
  notifyConductor,
}) {
  await notifyConductor({
    title: `${lane.id} ${distribution} image checkpoint passed`,
    description: "Image build, smoke test, provenance, and publication completed.",
    status: "success",
    fields: [
      { name: "Version", value: lane.version },
      { name: "Image", value: resultImage.image },
      { name: "Digest", value: `${resultImage.digest.slice(0, 19)}…` },
    ],
  });
}
