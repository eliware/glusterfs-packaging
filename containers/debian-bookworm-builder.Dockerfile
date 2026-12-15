ARG BASE_IMAGE=debian:12-slim
FROM ${BASE_IMAGE}

ENV DEBIAN_FRONTEND=noninteractive

# This is a compiler/runner base image only. Gluster packages are deliberately
# absent; package publication and repository access are separate workflow steps.
RUN apt-get update \
    && apt-get install --yes --no-install-recommends \
      build-essential ca-certificates ccache curl debhelper devscripts \
      dh-exec dh-python dpkg-dev equivs fakeroot git apt-utils \
      libicu72 pkg-config python3 rsync xz-utils \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /packaging
