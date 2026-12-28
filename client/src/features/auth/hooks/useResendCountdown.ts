import { useEffect, useState } from 'react';
export function useResendCountdown() {
  const [seconds, setSeconds] = useState(60);
  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);
  return { seconds, restart: () => setSeconds(60) };
}
