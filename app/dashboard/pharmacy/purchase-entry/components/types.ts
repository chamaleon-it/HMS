export interface BulkUpdateItem {
    _id: string;
    product: string;
    batch: string;
    qty: number;
    pack: number; // Changed from number to string based on usage in BulkUpdateTable
    noOfPack: number;
    unitPrice: number;
    expiryDate: string;
    purchasePrice: number;
    sgst_p: number;
    cgst_p: number;
    dis_p: number;
    dis: number;
    schema_free: number;
    schema_amt: number;
    amount: number;
}

export interface NewItem extends BulkUpdateItem {
    id: string;
    /**
     * Current inventory quantity for the selected product, in the same units
     * Pharmacy Inventory shows. Null when no product is selected or stock was
     * not on the product payload. Not the quantity being purchased.
     */
    availableStock?: number | null;
}
