export const EPEL_IMAGE_TARGETS = [
  {
    distribution: "centos-stream",
    baseKey: "centos",
    repositoryName: "centos10-gluster",
    required: true,
  },
  { distribution: "rocky", baseKey: "rocky", repositoryName: "rocky10-gluster", required: false },
  { distribution: "alma", baseKey: "alma", repositoryName: "alma10-gluster", required: false },
  {
    distribution: "oracle",
    baseKey: "oracle",
    repositoryName: "oracle10-gluster",
    required: false,
  },
];
