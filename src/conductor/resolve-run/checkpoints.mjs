export default function createCheckpointMatchers({ force, packageCheckpointInputsMatch }) {
  return {
    packageInputsMatch: (checkpoint, lane) =>
      !force && packageCheckpointInputsMatch(checkpoint, lane),
  };
}
