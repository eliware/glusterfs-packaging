import createPublicState from "../public-state.mjs";

export default function createStageCheckpoints({ stateFile, previous, readJson, atomicWrite }) {
  const stageCheckpoints = new Map();
  let checkpointWrite = Promise.resolve();
  const saveStageCheckpoint = (lane, checkpoint) => {
    stageCheckpoints.set(lane.id, checkpoint);
    checkpointWrite = checkpointWrite.then(async () => {
      const state = await readJson(stateFile, previous);
      state.checkpoints = { ...state.checkpoints, [lane.id]: checkpoint };
      await atomicWrite(stateFile, JSON.stringify(createPublicState(state), null, 2) + "\n");
    });
    return checkpointWrite;
  };
  return { stageCheckpoints, saveStageCheckpoint };
}
