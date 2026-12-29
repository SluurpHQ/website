// Orders in the spirit of Northwind, the sample shop every database tutorial
// uses: made up the same way on every load, so each example shows the same.

export const CATEGORIES = ["Beverages", "Condiments", "Confections", "Dairy", "Grains", "Meat", "Produce", "Seafood"];
export const COUNTRIES = ["Germany", "USA", "France", "Brazil", "UK"];
export const SHIPPERS = ["Speedy Express", "United Package", "Federal Shipping"];

export type Order = { category: string; country: string; shipper: string; date: string; total: number; shipped: boolean };

/** A small, fixed pseudo-random sequence: the same orders every time. */
function sequence(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

export const ORDERS: Order[] = (() => {
  const next = sequence(7);
  return Array.from({ length: 160 }, () => {
    const category = CATEGORIES[Math.floor(next() * CATEGORIES.length)];
    // A year of orders, July to June.
    const m = Math.floor(next() * 12);
    const [year, month] = m < 6 ? [2025, 7 + m] : [2026, m - 5];
    const day = 1 + Math.floor(next() * 28);
    // Beverages and Meat sell for more; everything has a long tail.
    const base = category === "Beverages" || category === "Meat" ? 420 : 240;
    return {
      category,
      country: COUNTRIES[Math.floor(next() ** 1.4 * COUNTRIES.length)],
      shipper: SHIPPERS[Math.floor(next() * SHIPPERS.length)],
      date: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
      total: Math.round(base * (0.3 + next() * next() * 3)),
      shipped: next() > 0.2,
    };
  });
})();
