/** "10 600 ₴": whole hryvnias, thousands apart, never broken over two lines. */
export const formatMoney = (cents: number) =>
  `${Math.round(cents / 100).toString().replace(/\B(?=(\d{3})+$)/g, "\u00a0")}\u00a0₴`;
