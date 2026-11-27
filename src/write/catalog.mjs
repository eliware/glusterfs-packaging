import runCatalog from "./catalog/run.mjs";

export default function writeCatalog(argv = process.argv, dependencies = {}) {
  return (dependencies.runCatalog || runCatalog)(argv, dependencies);
}
