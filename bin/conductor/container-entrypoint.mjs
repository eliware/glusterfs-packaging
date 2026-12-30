import launch from "../../src/conductor/launch.mjs";
import startConductorContainer from "../../src/conductor/container-entrypoint.mjs";

await launch(startConductorContainer);
