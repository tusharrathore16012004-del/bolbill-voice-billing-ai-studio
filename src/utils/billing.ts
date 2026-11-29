import type { BillItem, BillSummary, DiscountMode, GstMode, SavedItemRate } from "../types";

const BILINGUAL_SYNONYM_GROUPS: string[][] = [
  ["sugar", "chini", "cheeni", "shakar", "चीनी", "शक्कर"],
  ["milk", "doodh", "dudh", "amul milk", "amul doodh", "दूध", "अमूल दूध"],
  ["flour", "aata", "atta", "wheat flour", "आटा"],
  ["rice", "chawal", "basmati", "चावल"],
  ["salt", "namak", "नमक"],
  ["oil", "tel", "mustard oil", "refined oil", "तेल"],
  ["potato", "aalu", "aloo", "आलू"],
  ["onion", "pyaz", "pyaaz", "kanda", "प्याज"],
  ["tomato", "tamatar", "टमाटर"],
  ["tea", "chai", "chai patti", "चाय"],
  ["butter", "makkhan", "amul butter", "मक्खन"],
  ["paneer", "पनीर"],
  ["curd", "dahi", "दही"],
  ["bread", "ब्रेड"],
  ["egg", "eggs", "anda", "ande", "अंडा", "अंडे"],
  ["maggi", "मैगी"],
  ["dal", "daal", "lentils", "दाल"],
  ["ghee", "desi ghee", "घी"],
];

function normalizeItemText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[()[\],./\\-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getSynonymsForText(normalized: string): Set<string> {
  const tokens = new Set<string>([normalized]);
  const words = normalized.split(" ").filter(Boolean);
  for (const w of words) tokens.add(w);

  for (const group of BILINGUAL_SYNONYM_GROUPS) {
    const matched = group.some(
      (term) => normalized === term || words.includes(term) || normalized.includes(term)
    );
    if (matched) {
      for (const term of group) tokens.add(term);
    }
  }
  return tokens;
}

export function findSavedRateForItem(
  itemName: string,
  savedRates: SavedItemRate[]
): SavedItemRate | null {
  const normQuery = normalizeItemText(itemName);
  if (!normQuery || !Array.isArray(savedRates) || savedRates.length === 0) return null;

  // 1. Exact / comma-alias match first
  for (const entry of savedRates) {
    if (entry.rate <= 0) continue;
    const aliases = entry.name
      .split(/[,/|]+/)
      .map((part) => normalizeItemText(part))
      .filter(Boolean);
    if (aliases.some((alias) => alias === normQuery)) {
      return entry;
    }
  }

  // 2. Substring match when item name contains a full saved alias (e.g. "Organic Sugar" contains "Sugar")
  for (const entry of savedRates) {
    if (entry.rate <= 0) continue;
    const aliases = entry.name
      .split(/[,/|]+/)
      .map((part) => normalizeItemText(part))
      .filter(Boolean);
    if (aliases.some((alias) => alias.length >= 2 && normQuery.includes(alias))) {
      return entry;
    }
  }

  // 3. Bilingual Hindi/Hinglish/English synonym match
  const queryTerms = getSynonymsForText(normQuery);
  for (const entry of savedRates) {
    if (entry.rate <= 0) continue;
    const normEntry = normalizeItemText(entry.name);
    const entryTerms = getSynonymsForText(normEntry);
    for (const qTerm of queryTerms) {
      if (qTerm.length >= 2 && entryTerms.has(qTerm)) {
        return entry;
      }
    }
  }

  return null;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateItemSubtotal(item: Pick<BillItem, "quantity" | "unitPrice">): number {
  const qty = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 0;
  const price = Number.isFinite(item.unitPrice) && item.unitPrice > 0 ? item.unitPrice : 0;
  return roundCurrency(qty * price);
}

export function calculateBillSummary(
  items: BillItem[],
  discountMode: DiscountMode,
  discountValue: number,
  gstPercent: number,
  gstMode: GstMode
): BillSummary {
  const itemsSubtotal = roundCurrency(
    items.reduce((sum, item) => sum + calculateItemSubtotal(item), 0)
  );

  const safeDiscountVal = Number.isFinite(discountValue) && discountValue > 0 ? discountValue : 0;
  let discountAmount = 0;
  if (discountMode === "percent") {
    const cappedPct = Math.min(safeDiscountVal, 100);
    discountAmount = roundCurrency((itemsSubtotal * cappedPct) / 100);
  } else {
    discountAmount = roundCurrency(Math.min(safeDiscountVal, itemsSubtotal));
  }

  const afterDiscount = roundCurrency(Math.max(0, itemsSubtotal - discountAmount));
  const safeGst = Number.isFinite(gstPercent) && gstPercent > 0 ? Math.min(gstPercent, 100) : 0;

  let taxableValue = afterDiscount;
  let gstAmount = 0;
  let grandTotal = afterDiscount;

  if (safeGst > 0 && afterDiscount > 0) {
    if (gstMode === "exclusive") {
      taxableValue = afterDiscount;
      gstAmount = roundCurrency((afterDiscount * safeGst) / 100);
      grandTotal = roundCurrency(afterDiscount + gstAmount);
    } else {
      taxableValue = roundCurrency(afterDiscount / (1 + safeGst / 100));
      gstAmount = roundCurrency(afterDiscount - taxableValue);
      grandTotal = afterDiscount;
    }
  }

  const cgstAmount = roundCurrency(gstAmount / 2);
  const sgstAmount = roundCurrency(gstAmount - cgstAmount);

  return {
    itemsSubtotal,
    discountAmount,
    afterDiscount,
    taxableValue,
    gstAmount,
    cgstAmount,
    sgstAmount,
    grandTotal,
  };
}

const inrFormatter = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${inrFormatter.format(safe)}`;
}

export function formatQty(qty: number): string {
  if (!Number.isFinite(qty)) return "0";
  return Number(qty.toFixed(3)).toString();
}

export function formatReceiptTimestamp(date: Date = new Date()): string {
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}
