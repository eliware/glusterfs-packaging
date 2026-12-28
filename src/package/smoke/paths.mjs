export default function createSmokePaths(environment = process.env) {
  const kubernetes = Boolean(environment.KUBERNETES_SERVICE_HOST);
  return {
    mountRoot:
      environment.SMOKE_MOUNT_ROOT || (kubernetes ? "/scratch/mounts" : "/tmp/gluster-smoke"),
    brickRoot:
      environment.SMOKE_BRICK_ROOT ||
      (kubernetes ? "/scratch/bricks" : "/var/lib/gluster/smoke-brick"),
  };
}
