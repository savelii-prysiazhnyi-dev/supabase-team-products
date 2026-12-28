import { useEffect, useState } from 'react';
export function useRoster(userId: string) {
  const key = 'roster-open:' + userId;
  const [desktop, setDesktop] = useState(
    () => window.matchMedia('(min-width: 1024px)').matches,
  );
  const [docked, setDocked] = useState(
    () => localStorage.getItem(key) !== 'false',
  );
  const [drawer, setDrawer] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    function resize() {
      setDesktop(media.matches);
      setDrawer(false);
    }
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  function toggle() {
    if (desktop) {
      localStorage.setItem(key, String(!docked));
      setDocked(!docked);
    } else setDrawer(!drawer);
  }
  return { open: desktop ? docked : drawer, toggle };
}
