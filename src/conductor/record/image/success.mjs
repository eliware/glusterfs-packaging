import notifyImageCheckpoint from "../../notify/image-checkpoint.mjs";

export default async function recordImageSuccess({
  lane,
  value,
  checkpoint,
  images,
  saveStageCheckpoint,
  log,
  notifyConductor,
}) {
  const { distribution, imageResult, imageCheckpoint } = value;
  images.push(imageResult);
  checkpoint = { ...checkpoint, images: { ...checkpoint.images, [distribution]: imageCheckpoint } };
  await saveStageCheckpoint(lane, checkpoint);
  log(`${lane.id}: image passed`, distribution);
  await notifyImageCheckpoint({ lane, distribution, resultImage: imageResult, notifyConductor });
  return { checkpoint, images };
}
