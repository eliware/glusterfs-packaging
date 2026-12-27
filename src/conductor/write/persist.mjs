export default async function persistConductorState({ dryRun, stateFile, atomicWrite, state }) {
  if (!dryRun) await atomicWrite(stateFile, `${JSON.stringify(state, null, 2)}\n`);
  return state;
}
