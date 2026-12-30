ARG BASE_IMAGE=debian:12-slim
FROM ghcr.io/eliware/centos10-node26:latest AS node-runtime

FROM ${BASE_IMAGE}

ENV DEBIAN_FRONTEND=noninteractive

# This is a compiler/runner base image only. Gluster packages are deliberately
# absent; package publication and repository access are separate workflow steps.
RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
      build-essential ca-certificates ccache curl debhelper devscripts \
      dh-exec dh-python dpkg-dev fakeroot git apt-utils \
      bash-completion bison firewalld flex libacl1-dev libaio-dev libglib2.0-dev \
      libgoogle-perftools-dev libibverbs-dev libncurses-dev librdmacm-dev \
      libreadline-dev libsqlite3-dev libssl-dev libtirpc-dev liburcu-dev \
      libxml2-dev openssl pkgconf python3-dev rpcsvc-proto uuid-dev \
      libicu72 pkg-config python3 rsync xz-utils \
      libaio1 liburcu8 libtirpc3 libreadline8 libxml2 procps psmisc fuse3 \
      python3-prettytable python3-requests python3-jwt attr adduser xfsprogs e2fsprogs \
    && rm -rf /var/lib/apt/lists/*

RUN addgroup --system gluster \
    && adduser --system --no-create-home --home /var/lib/glusterd --ingroup gluster gluster
WORKDIR /packaging
COPY --from=node-runtime /opt/nodejs/26 /opt/nodejs/26
ENV PATH=/opt/nodejs/26/current/bin:$PATH
COPY bin/smoke-installed-package.mjs /usr/local/lib/gluster-packaging/bin/smoke-installed-package.mjs
COPY src/conductor/ /usr/local/lib/gluster-packaging/src/conductor/
COPY src/lib/ /usr/local/lib/gluster-packaging/src/lib/
COPY src/package/ /usr/local/lib/gluster-packaging/src/package/
COPY src/package/smoke/ /usr/local/lib/gluster-packaging/src/package/smoke/
COPY src/metadata/ /usr/local/lib/gluster-packaging/src/metadata/
COPY src/schema-version.mjs /usr/local/lib/gluster-packaging/src/schema-version.mjs
