FROM docker.io/library/docker@sha256:cc8dfc3346c62e18fef4a763004e6a4a09edbe23c2796b5a531bc416fea27439 AS docker-tools
FROM moby/buildkit:v0.35.2 AS buildkit-tools

FROM ghcr.io/eliware/centos10-node26:latest

ARG CONDUCTOR_SOURCE_REVISION

USER root

ENV PUPPETEER_SKIP_DOWNLOAD=true \
    CHROME_BIN=/usr/bin/chromium-browser

RUN dnf -y install dnf-plugins-core epel-release \
    && dnf config-manager --set-enabled crb \
    && dnf -y install ca-certificates chromium createrepo_c curl gnupg2 git jq openssh-clients rpm-build rpm-sign tar skopeo \
    && dnf clean all \
    && rm -rf /var/cache/dnf

RUN test -x "$CHROME_BIN"

WORKDIR /app
COPY --from=docker-tools /usr/local/bin/docker /usr/local/bin/docker
COPY --from=docker-tools /usr/local/libexec/docker/cli-plugins/docker-buildx /usr/local/libexec/docker/cli-plugins/docker-buildx
COPY --from=buildkit-tools /usr/bin/buildctl /usr/local/bin/buildctl
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
RUN --mount=type=bind,source=.,target=/source \
    revision="${CONDUCTOR_SOURCE_REVISION:-$(cat /source/.git/HEAD 2>/dev/null || true)}" \
    && touch /app/revision.env \
    && if echo "$revision" | grep -Eq '^[0-9a-f]{40}$'; then echo "CONDUCTOR_SOURCE_REVISION=$revision" > /app/revision.env; fi
COPY containers/ ./containers/
COPY assets/ ./assets/
COPY bin/ ./bin/
COPY src/ ./src/
COPY config/ ./config/
COPY docs/ ./docs/
COPY templates/ ./templates/
COPY patches/ ./patches/
RUN mkdir -p /var/lib/gluster-packaging/conductor \
    /var/lib/gluster-packaging/workspaces \
    /var/lib/gluster-packaging/smoke-results \
    /var/log/gluster-packaging \
    /var/tmp/gluster-packaging \
    && chown -R 10001:10001 /var/lib/gluster-packaging /var/log/gluster-packaging /var/tmp/gluster-packaging

USER 10001
ENTRYPOINT ["node", "--env-file=/app/revision.env", "bin/conductor/container-entrypoint.mjs"]
