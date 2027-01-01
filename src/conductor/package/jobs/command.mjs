export default function buildCommand(root, env, fd) {
  return [
    "bash",
    ["/app/containers/restrict.sh", "bash", "/app/containers/build.sh"],
    {
      cwd: root,
      env,
      detached: true,
      stdio: ["ignore", fd, fd],
    },
  ];
}
