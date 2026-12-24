import { useEffect, useState } from 'react';

/**
 * Delays showing a loading indicator (e.g. skeleton) to avoid flicker on fast responses
 * without adding any artificial minimum display duration once data arrives.
 */
export function useDelayedLoading(isLoading: boolean, delayMs = 150): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setVisible(false);
      return;
    }

    const timer = setTimeout(() => {
      setVisible(true);
    }, delayMs);

    return () => {
      clearTimeout(timer);
    };
  }, [isLoading, delayMs]);

  return isLoading && visible;
}
