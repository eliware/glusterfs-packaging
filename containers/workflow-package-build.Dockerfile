ARG NODE_RUNTIME=ghcr.io/eliware/centos10-node26:latest
ARG BUILDER_IMAGE
FROM ${NODE_RUNTIME} AS node-runtime

FROM ${BUILDER_IMAGE} AS package-build

COPY --from=node-runtime /opt/nodejs/26 /opt/nodejs/26
ENV PATH=/opt/nodejs/26/current/bin:${PATH}

WORKDIR /packaging
COPY . /packaging/

ARG PACKAGE_FORMAT
ARG CHANNEL
ARG SOURCE_REF
ARG SOURCE_COMMIT
ARG GLUSTER_VERSION
ARG PACKAGE_VERSION
ARG TARGET_OS
ARG DEB_SUITE

ENV PACKAGE_FORMAT=${PACKAGE_FORMAT} \
    CHANNEL=${CHANNEL} \
    SOURCE_REF=${SOURCE_REF} \
    SOURCE_COMMIT=${SOURCE_COMMIT} \
    GLUSTER_VERSION=${GLUSTER_VERSION} \
    DEB_PACKAGE_VERSION=${PACKAGE_VERSION} \
    PACKAGE_VERSION_OVERRIDE=${PACKAGE_VERSION} \
    TARGET_OS=${TARGET_OS} \
    DEB_SUITE=${DEB_SUITE} \
    SOURCE_DIR=/workspace/source \
    SOURCE_MAIN_DIR=/workspace/source-main \
    SOURCE_PREPARED=1 \
    SELINUX_SOURCE_DIR=/workspace/selinux-source \
    WORKSPACE_ROOT=/workspace \
    OUTPUT_DIR=/out/package \
    STABLE_DIR=/workspace/stable \
    CCACHE_DIR=/workspace/ccache \
    BUILD_TMPFS_SIZE=10g

RUN mkdir -p /checkout /cache-disk /workspace /seed /out/package \
    && git init /checkout \
    && git -C /checkout remote add origin https://github.com/gluster/glusterfs.git \
    && git -C /checkout fetch --depth 1 origin "${SOURCE_COMMIT}" \
    && git -C /checkout checkout --detach FETCH_HEAD \
    && test "$(git -C /checkout rev-parse HEAD)" = "${SOURCE_COMMIT}"

RUN if [ "${PACKAGE_FORMAT}" = "rpm" ]; then \
      BUILD_CONFIG=/packaging/config/el10-x86_64.env node /packaging/bin/build-ram-package.mjs; \
    elif [ "${PACKAGE_FORMAT}" = "deb" ]; then \
      BUILD_CONFIG="/packaging/config/${TARGET_OS}-$([ "${TARGET_OS}" = "ubuntu" ] && printf noble || printf bookworm)-amd64.env" \
      node /packaging/bin/build-ram-package.mjs; \
    else \
      echo "unsupported package format" >&2; exit 1; \
    fi

RUN if [ "${PACKAGE_FORMAT}" = "rpm" ]; then \
      createrepo_c --update /out/package; \
      find /out/package -maxdepth 1 -name '*.rpm' -type f -print0 | sort -z | xargs -0 sha256sum > /out/package/SHA256SUMS; \
    else \
      node /packaging/bin/make-apt-repository.mjs /out/package stable amd64; \
    fi

FROM scratch AS candidate
COPY --from=package-build /out/package/ /
