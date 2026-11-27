import { IMAGE_REPOSITORY } from "../repository.mjs";
export default function imageReference(tag, repository = IMAGE_REPOSITORY) {
  return `${repository}:${tag}`;
}
