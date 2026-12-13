"use client";

/* The private key a guest scan's browser keeps (see lib/scan/guest.ts). Only this browser can claim the report. */

const keyOf = (id: string) => `pagelyt:guest:${id}`;

export function saveGuestKey(id: string, key: string) {
  try {
    localStorage.setItem(keyOf(id), key);
  } catch {
    /* private mode: the report stays a glimpse here */
  }
}

export function readGuestKey(id: string): string | null {
  try {
    return localStorage.getItem(keyOf(id));
  } catch {
    return null;
  }
}

export function dropGuestKey(id: string) {
  try {
    localStorage.removeItem(keyOf(id));
  } catch {
    /* nothing to drop */
  }
}
