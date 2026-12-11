/* Beacon, Pagelyt's chat helper: a small lighthouse with its light shining. Used on the chat buttons, the chat header
   and Beacon's message avatar (dashboard/assistant.tsx, beacon-home.tsx). Draws in currentColor. */
export function BeaconIcon({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 8h4l1.4 12H8.6L10 8Z" />
      <path d="M9.5 8 12 4.5 14.5 8" />
      <path d="M9.2 13.5h5.6" />
      <path d="M6.5 20.5h11" />
      <path d="M7.2 5.2 4 3.8M7 8.4H3.6M16.8 5.2 20 3.8M17 8.4h3.4" />
    </svg>
  );
}
