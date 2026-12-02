import { useCallback, useState } from 'react';

/** UI preference remembered per device (range, toggles). Falls back silently if storage is blocked. */
export function usePersistentState<T extends string>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try {
      return (localStorage.getItem(`ui.${key}`) as T) ?? initial;
    } catch {
      return initial;
    }
  });
  const set = useCallback(
    (next: T) => {
      setV(next);
      try {
        localStorage.setItem(`ui.${key}`, next);
      } catch {
        /* ignore */
      }
    },
    [key],
  );
  return [v, set];
}
