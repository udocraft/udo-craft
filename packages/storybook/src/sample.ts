const svg = (fill: string, label: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="600" height="600" fill="${fill}"/><text x="300" y="310" font-size="40" font-family="sans-serif" text-anchor="middle" fill="#111">${label}</text></svg>`)}`;

/** Inline images, so stories need no network. */
export const FRONT = svg("#e8ecf7", "Front");
export const BACK = svg("#dfe7df", "Back");
