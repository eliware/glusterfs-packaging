FROM ghcr.io/eliware/centos10-node26:latest


USER root
RUN dnf -y install dnf-plugins-core epel-release \
    && dnf config-manager --set-enabled crb \
    && dnf -y install \
      autoconf automake bash-completion bison cmake curl diffutils file firewalld firewalld-filesystem \
      flex fuse-devel fuse3 procps-ng python3-pyxattr rpcbind gcc gcc-c++ \
      git glib2-devel libacl-devel libaio-devel libattr-devel libcmocka-devel \
      libcurl-devel libibverbs-devel libtirpc-devel libtool liburing-devel \
      gperftools-devel libatomic libuuid-devel libxml2-devel lvm2-devel make ncurses-devel openssl-devel \
      openssl patch pkgconfig pkgconf-pkg-config python3-devel readline-devel rpm-build rpm-sign rpmdevtools \
      rpcgen selinux-policy-devel sqlite-devel systemtap-sdt-devel tar util-linux ccache rsync \
      userspace-rcu-devel xfsprogs zlib-devel createrepo_c \
      jq ca-certificates gnupg2 openssh-clients gzip xz \
    && dnf clean all \
    && rm -rf /var/cache/dnf

RUN dnf -y install psmisc && dnf clean all
RUN groupadd -r gluster && useradd -r -g gluster -d /run/gluster -s /sbin/nologin gluster \
    && install -d -o gluster -g gluster -m 0775 /run/gluster

ARG CONDUCTOR_SOURCE_REVISION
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
    /workspace /lanes/epel10-stable /lanes/epel10-rolling \
    /var/log/gluster-packaging \
    /var/tmp/gluster-packaging \
    && chown -R 10001:10001 /workspace /lanes /var/lib/gluster-packaging /var/log/gluster-packaging /var/tmp/gluster-packaging

USER 10001
ENTRYPOINT ["node", "--env-file=/app/revision.env", "bin/conductor/container-entrypoint.mjs"]
