import { useEffect, useState } from "react";

/** Like useState, but the value is kept in localStorage. Loaded after the first render so the server and browser pages match. */
export function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) setValue(JSON.parse(raw) as T);
    } catch {
      // Storage blocked or unreadable: start empty.
    }
    setReady(true);
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage full or blocked: the page still works, it just won't be remembered.
    }
  }, [key, value, ready]);

  return [value, setValue] as const;
}
