export default function assignLaneBuilders(lanes, env) {
  const builder = env("RPM_BUILDER_IMAGE", "");
  if (!/^[^@\s]+@sha256:[a-f0-9]{64}$/.test(builder))
    throw new Error("RPM_BUILDER_IMAGE requires a pinned digest");
  for (const lane of lanes) lane.builderImage = builder;
  return lanes;
}
