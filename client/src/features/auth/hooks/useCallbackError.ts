import { useLocation } from 'react-router';

export function useCallbackError() {
  const { hash, search, state } = useLocation();
  const params = new URLSearchParams(search);
  for (const [key, value] of new URLSearchParams(hash.slice(1)))
    params.set(key, value);
  const urlError = params.has('error') || params.has('error_code');
  return {
    urlError,
    failed: urlError || state?.callbackError === true,
    expired:
      params.get('error_code') === 'otp_expired' || state?.expired === true,
  };
}
