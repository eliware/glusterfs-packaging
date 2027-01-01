FROM ghcr.io/eliware/centos10-node26:latest

ARG CONDUCTOR_SOURCE_REVISION

USER root


RUN dnf -y install dnf-plugins-core epel-release \
    && dnf config-manager --set-enabled crb \
    && dnf -y install ca-certificates createrepo_c curl gnupg2 git jq openssh-clients rpm-build rpm-sign tar \
    && dnf clean all \
    && rm -rf /var/cache/dnf


WORKDIR /app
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
