export default function createSmokeRequestWithTimeout(request, timeoutMs) {
  return (url, options = {}) => {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = options.signal
      ? AbortSignal.any([options.signal, timeoutSignal])
      : timeoutSignal;
    return request(url, { ...options, signal });
  };
}
