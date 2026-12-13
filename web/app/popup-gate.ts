"use client";

import { useSyncExternalStore } from "react";
import { CONSENT_SAVED_EVENT, isUntracked, readConsent } from "@/lib/analytics";
import { readStored } from "./beacon-seen";

/* Keeps the corner pop-ups from arriving all at once. Order on the home page: the cookie bar first, then Beacon's
   "Need a hand?" bubble once a cookie choice is made, then the "Need a developer?" pill (hire-nudge.tsx) only after
   the visitor has scrolled past the hero and Beacon's bubble is gone (opened or dismissed). */

const onConsent = (cb: () => void) => {
  window.addEventListener(CONSENT_SAVED_EVENT, cb);
  return () => window.removeEventListener(CONSENT_SAVED_EVENT, cb);
};

/** True once the cookie bar is out of the way: a choice is saved, or the page never shows the bar. */
export function useConsentAnswered() {
  return useSyncExternalStore(onConsent, () => readConsent() !== null || isUntracked(location.pathname), () => false);
}

/** Homepage Beacon: when its preview bubble was last opened or dismissed (beacon-home.tsx). */
export const BEACON_HOME_KEY = "beacon-home-seen";
const WEEK = 7 * 86_400_000;
/** True while Beacon's homepage preview bubble is due (not opened or dismissed in the last 7 days). */
export const beaconHomeFresh = () => Date.now() - (Number(readStored(BEACON_HOME_KEY)) || 0) > WEEK;
