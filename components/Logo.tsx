/** A plane window with the wing outside. app/icon.svg is the same drawing. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="8 0 48 64" className={className} aria-hidden="true">
      <rect x="11" y="3" width="42" height="58" rx="20" fill="#5a1f63" />
      <path d="M18 23a14 14 0 0 1 28 0v18a14 14 0 0 1-28 0z" fill="#ffb58a" />
      <path d="M18 38.5 41 27l2.5 1.5L31 41.5l-1.5 13.3A14 14 0 0 1 18 41z" fill="#fff" />
      <path d="M41 27l2.2-7 2.6-.8-2.300 9.3z" fill="#ef4f78" />
    </svg>
  );
}
