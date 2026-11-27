import parseConductorCliArgs from "./cli.mjs";
import createConductorConfig from "./config.mjs";

export default function readConductorOptions({
  argv,
  parseArgs = parseConductorCliArgs,
  createConfig = createConductorConfig,
}) {
  const {
    cliArgs,
    dryRun,
    force,
    helpRequested,
    noRebuild: cliNoRebuild,
    skipPublication: cliSkipPublication,
  } = parseArgs(argv);
  return {
    dryRun,
    force,
    helpRequested,
    config: createConfig({ cliArgs, cliNoRebuild, cliSkipPublication }),
  };
}
