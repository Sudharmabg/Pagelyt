"use client";

import { useSyncExternalStore } from "react";

/* Which Beacon tips a visitor has already seen, kept in localStorage (dashboard: per report and view; homepage: when
   the preview was last opened or dismissed). `useBeaconSeen` re-reads after `markBeaconSeen` or a change in another
   tab. `read` must return a primitive; `server` is what the page renders before it knows (no tip). */

const EVENT = "beacon-seen";
const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

export const readStored = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export function useBeaconSeen<T extends string | number | boolean | null>(read: () => T, server: T): T {
  return useSyncExternalStore(subscribe, read, () => server);
}

export function markBeaconSeen(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}
