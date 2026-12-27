export default async function withCandidatePublicationLock({ publishRoot, publish, acquireLock }) {
  const release = await acquireLock(publishRoot);
  try {
    return await publish();
  } finally {
    await release();
  }
}
