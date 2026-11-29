export type SpeechLanguage = "hi-IN" | "en-IN";

export type DiscountMode = "percent" | "flat";

export type GstMode = "exclusive" | "inclusive";

export type PaymentMethod = "Cash" | "UPI" | "Card";

export interface BillItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  priceUncertain?: boolean;
}

export interface SavedItemRate {
  id: string;
  name: string;
  unit: string;
  rate: number;
}

export interface ShopProfile {
  name: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  defaultGstPercent: number;
  defaultItemRates: SavedItemRate[];
}

export interface BillSummary {
  itemsSubtotal: number;
  discountAmount: number;
  afterDiscount: number;
  taxableValue: number;
  gstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  grandTotal: number;
}

export interface ParseOrderApiResponse {
  items: Array<{
    name: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    subtotal: number;
    priceUncertain: boolean;
  }>;
  discountPercent: number | null;
  discountFlat: number | null;
  gstPercent: number | null;
  customerNote: string | null;
}

export interface SavedBill {
  billNumber: string;
  timestamp: string;
  customerName: string;
  paymentMethod: PaymentMethod;
  items: BillItem[];
  discountMode: DiscountMode;
  discountValue: number;
  gstPercent: number;
  gstMode: GstMode;
  grandTotal: number;
}
