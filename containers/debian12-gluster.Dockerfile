ARG BASE_IMAGE=debian:12-slim
ARG BASE_IMAGE_RESOLVED=${BASE_IMAGE}
FROM ${BASE_IMAGE_RESOLVED}
ARG BASE_IMAGE
ARG DEB_REPO_URL
ARG LOCAL_PACKAGE_SOURCE=local-signed-repository
ARG GLUSTER_VERSION=unknown
ARG DISTRIBUTION=debian
ARG BASE_IMAGE_DIGEST=unknown
ARG PACKAGING_COMMIT=unknown
ARG SOURCE_REF=unknown
ARG SOURCE_COMMIT=unknown
ARG PACKAGE_CANDIDATE=unknown
ARG PACKAGE_PROVENANCE=unknown
ARG APT_GPG_KEY_URL=https://glusterfs.eliware.org/keys/RPM-GPG-KEY-ELIWARE-GLUSTER
LABEL org.opencontainers.image.title="eliware GlusterFS Debian-family image" \
      org.opencontainers.image.version="${GLUSTER_VERSION}" \
      org.opencontainers.image.revision="${PACKAGING_COMMIT}" \
      org.opencontainers.image.base.name="${DISTRIBUTION}" \
      org.eliware.gluster.base-image.digest="${BASE_IMAGE_DIGEST}" \
      org.eliware.gluster.base-image.reference="${BASE_IMAGE}" \
      org.eliware.gluster.source-ref="${SOURCE_REF}" \
      org.eliware.gluster.source-commit="${SOURCE_COMMIT}" \
      org.eliware.gluster.distribution="${DISTRIBUTION}" \
      org.eliware.gluster.deb-repository="${DEB_REPO_URL}" \
      org.eliware.gluster.package-candidate="${PACKAGE_CANDIDATE}" \
      org.eliware.gluster.package-provenance="${PACKAGE_PROVENANCE}"
LABEL org.eliware.gluster.package-source="${LOCAL_PACKAGE_SOURCE}"
COPY --from=package-repository / /package-repository/
COPY --from=repository-key /RPM-GPG-KEY-ELIWARE-GLUSTER /tmp/RPM-GPG-KEY-ELIWARE-GLUSTER
RUN apt-get update && apt-get install --yes --no-install-recommends bash procps fuse3 ca-certificates curl gnupg \
    && rm -rf /var/lib/apt/lists/*
COPY assets/eliware-brand.svg /usr/share/glusterfs/eliware-brand.svg
RUN gpg --dearmor --batch --yes --output /usr/share/keyrings/eliware-glusterfs.gpg /tmp/RPM-GPG-KEY-ELIWARE-GLUSTER \
    && rm -f /tmp/RPM-GPG-KEY-ELIWARE-GLUSTER \
    && printf 'deb [signed-by=/usr/share/keyrings/eliware-glusterfs.gpg] file:/package-repository stable main\n' > /etc/apt/sources.list.d/eliware-glusterfs.list \
    && apt-get update \
    && apt-get install --yes --no-install-recommends glusterfs-client glusterfs-server \
    && rm -rf /var/lib/apt/lists/*
