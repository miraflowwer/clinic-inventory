import { useEffect, useState } from 'react';

const SPLIT_PANE_QUERY = '(min-width: 900px)';

export function useIsSplitPane(): boolean {
  const [isSplit, setIsSplit] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia(SPLIT_PANE_QUERY).matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mql = window.matchMedia(SPLIT_PANE_QUERY);
    const handleChange = (event: MediaQueryListEvent) => {
      setIsSplit(event.matches);
    };
    setIsSplit(mql.matches);
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handleChange);
      return () => mql.removeEventListener('change', handleChange);
    }
    mql.addListener(handleChange);
    return () => mql.removeListener(handleChange);
  }, []);

  return isSplit;
}
