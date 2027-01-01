export default async function runConductorLane(lane, context) {
  const packageState = await context.runLanePackage(lane, context);
  return context.finishLaneResult({
    lane,
    dryRun: context.dryRun,
    skipPublication: context.skipPublication,
    candidate: packageState.candidate,
    result: packageState.result,
    validationTemp: packageState.validationTemp,
    rm: context.rm,
    log: context.log,
    checkpoint: packageState.checkpoint,
    smoke: packageState.smoke,
    baseImageReference: context.baseImageReference,
    baseDigest: context.baseDigest,
  });
}
