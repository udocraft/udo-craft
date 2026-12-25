/** The U:DO map pin: the logo's "U:" in the brand colour. Its tip is the bottom centre of the box. */
export function MapPinMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 60" className={className} aria-hidden="true">
      <path
        d="M24 59C24 59 45 38.5 45 23.5C45 11.6 35.6 2 24 2C12.4 2 3 11.6 3 23.5C3 38.5 24 59 24 59Z"
        fill="var(--color-primary)" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round"
      />
      <g transform="translate(12 13.5) scale(0.0865)" fill="#fff">
        <path d="M0 0H87.27V109.09H109.09V0H196.36V141.82C196.36 204.55 152.41 240 98.18 240C43.96 240 0 201.82 0 141.82Z" />
        <circle cx="245.45" cy="70.91" r="32.73" />
        <circle cx="245.45" cy="169.09" r="32.73" />
      </g>
    </svg>
  );
}
