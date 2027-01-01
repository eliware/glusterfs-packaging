export default function createLaneDependencies({ dependencies, conductorLease }) {
  return {
    createRequestId: dependencies.createRequestId,
    conductorLease,
    atomicWrite: dependencies.atomicWrite,
    env: dependencies.env,
    exists: dependencies.exists,
    readFile: dependencies.readFile,
    readdir: dependencies.readdir,
    rename: dependencies.rename,
    stat: dependencies.stat,
    repoRoot: dependencies.repoRoot,
    run: dependencies.run,
    writeFile: dependencies.writeFile,
    mkdir: dependencies.mkdir,
    runInteractive: dependencies.runInteractive,
    rm: dependencies.rm,
    appendFile: dependencies.appendFile,
    notifyConductor: dependencies.notifyConductor,
    tempDir: dependencies.tempDir,
    assertValidationRecord: dependencies.assertValidationRecord,
    markPublicationVerified: dependencies.markPublicationVerified,
  };
}
