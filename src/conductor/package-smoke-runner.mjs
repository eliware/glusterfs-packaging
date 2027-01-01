export default function createPackageSmokeRunner({ services, config, runtime }) {
  return async (smokeInput) => {
    const tokenFile = services.env(
      "CONDUCTOR_KUBERNETES_TOKEN_FILE",
      "/var/run/secrets/kubernetes.io/serviceaccount/token",
    );
    const token = (await services.readFile(tokenFile, "utf8")).trim();
    const apiRoot = services.env(
      "CONDUCTOR_KUBERNETES_API",
      `https://${services.env("KUBERNETES_SERVICE_HOST", "kubernetes.default.svc")}:${services.env("KUBERNETES_SERVICE_PORT_HTTPS", "443")}`,
    );
    return services.runKubernetesSmokeJob({
      request: services.createKubernetesClient({ apiRoot, token }),
      environment: Object.fromEntries(
        [
          "CONDUCTOR_SMOKE_NAMESPACE",
          "CONDUCTOR_SMOKE_PVC",
          "CONDUCTOR_WORKSPACE_PVC_SUBPATH",
          "CONDUCTOR_SMOKE_RESULT_PVC_SUBPATH",
          "CONDUCTOR_SMOKE_NODE_SELECTOR",
          "CONDUCTOR_SMOKE_IMAGE_PULL_SECRET",
        ].map((name) => [name, services.env(name, "")]),
      ),
      ...smokeInput,
      workspaceRoot: config.workspaceRoot,
      smokeResultRoot: config.smokeResultRoot,
      image: smokeInput.builderImage,
      command: ["node", "--input-type=module", "-e"],
      args: [
        await services.readFile(
          new URL("../../bin/smoke-installed-package.mjs", import.meta.url),
          "utf8",
        ),
      ],
      readFile: services.readFile,
      mkdir: services.mkdir,
      rm: services.rm,
      log: runtime.log,
      signal: runtime.signal,
    });
  };
}
