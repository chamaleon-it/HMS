/**
 * Current on-hand stock from a pharmacy item, the same `quantity` Pharmacy
 * Inventory displays. A missing or non-finite value means stock is unknown.
 * Zero and negatives are real balances and are kept.
 */
export function readAvailableStock(quantity: unknown): number | null {
    if (typeof quantity !== "number" || !Number.isFinite(quantity)) return null;
    return quantity;
}

/** Zero stays "0". Unknown stock is an em dash. Negatives are preserved. */
export function formatAvailableStock(quantity: number | null | undefined): string {
    if (typeof quantity !== "number" || !Number.isFinite(quantity)) return "—";
    return String(quantity);
}
