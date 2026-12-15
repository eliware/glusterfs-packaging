ARG BASE_IMAGE=quay.io/centos/centos:stream10
ARG BASE_IMAGE_RESOLVED=${BASE_IMAGE}
FROM ${BASE_IMAGE_RESOLVED}

ARG BASE_IMAGE
ARG RELEASE_VERSION=stable
ARG DISTRIBUTION=centos-stream
ARG PACKAGING_COMMIT=unknown
ARG BASE_IMAGE_DIGEST=unknown
ARG SOURCE_REF=unknown
ARG SOURCE_COMMIT=unknown
ARG RPM_REPO_URL
ARG RPM_METADATA_SHA256
ARG LOCAL_PACKAGE_SOURCE=local-signed-repository
ARG PACKAGE_CANDIDATE=unknown
ARG PACKAGE_PROVENANCE=unknown
ARG RPM_GPG_KEY_URL=https://glusterfs.eliware.org/keys/RPM-GPG-KEY-ELIWARE-GLUSTER

LABEL org.opencontainers.image.title="Eliware ${DISTRIBUTION} GlusterFS"
LABEL org.opencontainers.image.description="Minimal GlusterFS runtime and bootstrap base image"
LABEL org.opencontainers.image.source="https://github.com/eliware/glusterfs-packaging"
LABEL org.opencontainers.image.version="${RELEASE_VERSION}"
LABEL org.opencontainers.image.revision="${PACKAGING_COMMIT}"
LABEL org.eliware.gluster.base-image.digest="${BASE_IMAGE_DIGEST}"
LABEL org.eliware.gluster.base-image.reference="${BASE_IMAGE}"
LABEL org.eliware.gluster.source-ref="${SOURCE_REF}"
LABEL org.eliware.gluster.source-commit="${SOURCE_COMMIT}"
LABEL org.eliware.gluster.distribution="${DISTRIBUTION}"
LABEL org.eliware.gluster.rpm-repository="${RPM_REPO_URL}"
LABEL org.eliware.gluster.rpm-metadata-sha256="${RPM_METADATA_SHA256}"
LABEL org.eliware.gluster.package-candidate="${PACKAGE_CANDIDATE}"
LABEL org.eliware.gluster.package-provenance="${PACKAGE_PROVENANCE}"
LABEL org.eliware.gluster.package-source="${LOCAL_PACKAGE_SOURCE}"

COPY --from=package-repository / /package-repository/
COPY --from=repository-key /RPM-GPG-KEY-ELIWARE-GLUSTER /tmp/RPM-GPG-KEY-ELIWARE-GLUSTER

RUN test -n "${RPM_REPO_URL}" \
    && test -n "${RPM_METADATA_SHA256}" \
    && dnf -y install dnf-plugins-core \
    && dnf -y install epel-release \
    && dnf config-manager --set-enabled crb \
    && rpm --import /tmp/RPM-GPG-KEY-ELIWARE-GLUSTER \
    && printf '[eliware-glusterfs]\nname=Eliware GlusterFS\nbaseurl=file:///package-repository\nenabled=1\ngpgcheck=1\nrepo_gpgcheck=1\ngpgkey=file:///tmp/RPM-GPG-KEY-ELIWARE-GLUSTER\n' > /etc/yum.repos.d/eliware-glusterfs.repo \
    && printf '%s  /package-repository/repodata/repomd.xml\n' "${RPM_METADATA_SHA256}" | sha256sum --check --status \
    && dnf -y --enablerepo=eliware-glusterfs install \
         glusterfs glusterfs-server glusterfs-selinux glusterfs-cli \
         glusterfs-client-xlators glusterfs-fuse glusterfs-gnfs \
         libgfapi0 libgfchangelog0 libgfrpc0 libgfxdr0 libglusterfs0 \
         python3-gluster nodejs \
    && dnf clean all \
    && rm -rf /var/cache/dnf

COPY bin/gluster-bootstrap.mjs /usr/local/bin/gluster-bootstrap.mjs
RUN chmod 0755 /usr/local/bin/gluster-bootstrap.mjs

WORKDIR /app

# The operator supplies the bootstrap environment; application images may
# override this entrypoint when they need a different process supervisor.
ENTRYPOINT ["/usr/local/bin/gluster-bootstrap.mjs"]
CMD []
