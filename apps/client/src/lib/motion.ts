/**
 * The motion tokens of packages/styles/tokens.css for framer-motion, which cannot read
 * CSS variables for timing. Keep the values in step with the CSS.
 */
export const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/** Seconds. */
export const DURATION = { fast: 0.15, base: 0.2, slow: 0.32, reveal: 0.5 } as const;
