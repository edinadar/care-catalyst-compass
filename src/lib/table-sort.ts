export type SortValue = string | number | null | undefined;

export function sortTableRows<T>(rows: readonly T[], value: (row: T) => SortValue, direction: "asc" | "desc"): T[] {
  return [...rows].sort((a, b) => {
    const av = value(a);
    const bv = value(b);
    // Keep empty cells last in either direction.
    const emptyA = av == null || av === "";
    const emptyB = bv == null || bv === "";
    if (emptyA || emptyB) return Number(emptyA) - Number(emptyB);
    const comparison = typeof av === "number" && typeof bv === "number"
      ? av - bv
      : String(av).localeCompare(String(bv), "en", { numeric: true, sensitivity: "base" });
    return direction === "asc" ? comparison : -comparison;
  });
}