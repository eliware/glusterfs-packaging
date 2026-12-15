export default function pathError(action, target, error) {
  return new Error(`Could not ${action} ${target}: ${error.message}`, { cause: error });
}
