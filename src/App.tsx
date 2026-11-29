import { useCallback, useEffect, useMemo, useState } from "react";
import { BillTable } from "./components/BillTable";
import { BillingSummaryPanel } from "./components/BillingSummaryPanel";
import { ReceiptPreview } from "./components/ReceiptPreview";
import { ShopSettingsModal } from "./components/ShopSettingsModal";
import { VoiceCaptureCard } from "./components/VoiceCaptureCard";
import { useSpeechOrder } from "./hooks/useSpeechOrder";
import type {
  BillItem,
  DiscountMode,
  GstMode,
  ParseOrderApiResponse,
  PaymentMethod,
  ShopProfile,
  SpeechLanguage,
} from "./types";
import {
  calculateBillSummary,
  findSavedRateForItem,
  formatReceiptTimestamp,
} from "./utils/billing";
import { downloadReceiptPng, downloadReceiptText } from "./utils/receiptExport";

const SHOP_STORAGE_KEY = "bolbill_shop_profile_v1";
const BILL_NUM_STORAGE_KEY = "bolbill_next_bill_number_v1";

const DEFAULT_SHOP: ShopProfile = {
  name: "Shree Ganesh Kirana & Mart",
  tagline: "Daily Essentials & Groceries",
  address: "Main Market Road",
  phone: "",
  gstin: "",
  defaultGstPercent: 0,
  defaultItemRates: [
    { id: "preset_sugar", name: "Sugar, Chini", unit: "kg", rate: 45 },
    { id: "preset_milk", name: "Amul Milk, Doodh", unit: "L", rate: 66 },
    { id: "preset_aata", name: "Aata, Wheat Flour", unit: "kg", rate: 42 },
  ],
};

function createItemId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function loadSavedShop(): ShopProfile {
  try {
    const raw = localStorage.getItem(SHOP_STORAGE_KEY);
    if (!raw) return DEFAULT_SHOP;
    const parsed = JSON.parse(raw) as Partial<ShopProfile>;
    return {
      ...DEFAULT_SHOP,
      ...parsed,
      defaultItemRates: Array.isArray(parsed.defaultItemRates)
        ? parsed.defaultItemRates
        : DEFAULT_SHOP.defaultItemRates,
    };
  } catch {
    return DEFAULT_SHOP;
  }
}

function loadSavedBillNumber(): number {
  try {
    const raw = localStorage.getItem(BILL_NUM_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 1001;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1001;
  } catch {
    return 1001;
  }
}

export default function App() {
  const [shop, setShop] = useState<ShopProfile>(() => loadSavedShop());
  const [billNumberCounter, setBillNumberCounter] = useState<number>(() => loadSavedBillNumber());
  const [billTimestamp, setBillTimestamp] = useState<string>(() => formatReceiptTimestamp());

  const [activeView, setActiveView] = useState<"billing" | "receipt">("billing");
  const [isShopModalOpen, setIsShopModalOpen] = useState(false);

  const [language, setLanguage] = useState<SpeechLanguage>("hi-IN");
  const [orderText, setOrderText] = useState("");
  const [autoExtractOnStop, setAutoExtractOnStop] = useState(true);
  const [appendMode, setAppendMode] = useState(true);
  const [isExtracting, setIsExtracting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [items, setItems] = useState<BillItem[]>([]);
  const [discountMode, setDiscountMode] = useState<DiscountMode>("percent");
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [gstPercent, setGstPercent] = useState<number>(() => loadSavedShop().defaultGstPercent);
  const [gstMode, setGstMode] = useState<GstMode>("exclusive");
  const [customerName, setCustomerName] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");

  const billNumberStr = String(billNumberCounter);

  useEffect(() => {
    try {
      localStorage.setItem(SHOP_STORAGE_KEY, JSON.stringify(shop));
    } catch {
      // Ignore storage quota errors
    }
  }, [shop]);

  useEffect(() => {
    try {
      localStorage.setItem(BILL_NUM_STORAGE_KEY, String(billNumberCounter));
    } catch {
      // Ignore storage quota errors
    }
  }, [billNumberCounter]);

  useEffect(() => {
    if (!statusNotice) return;
    const timer = setTimeout(() => setStatusNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [statusNotice]);

  const extractOrder = useCallback(
    async (textToParse: string) => {
      const trimmed = textToParse.trim();
      if (!trimmed) return;

      setIsExtracting(true);
      setApiError(null);

      try {
        const res = await fetch("/api/parse-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: trimmed,
            languageHint: language === "hi-IN" ? "Hindi / Hinglish" : "Indian English",
          }),
        });

        const payload = (await res.json().catch(() => ({}))) as
          | ParseOrderApiResponse
          | { error?: string };

        if (!res.ok) {
          const message =
            "error" in payload && payload.error
              ? payload.error
              : `Request failed with status ${res.status}.`;
          setApiError(message);
          return;
        }

        const data = payload as ParseOrderApiResponse;
        if (!Array.isArray(data.items) || data.items.length === 0) {
          setApiError(
            "No billable items were detected in that phrase. Try mentioning item names with quantities, e.g. '2 kg sugar 90'."
          );
          return;
        }

        let autoFilledCount = 0;
        const newItems: BillItem[] = data.items.map((item) => {
          const needsRate = item.priceUncertain || item.unitPrice <= 0;
          const savedMatch = needsRate
            ? findSavedRateForItem(item.name, shop.defaultItemRates)
            : null;

          if (savedMatch) {
            autoFilledCount += 1;
            return {
              id: createItemId(),
              name: item.name,
              quantity: item.quantity,
              unit: item.unit === "pcs" && savedMatch.unit ? savedMatch.unit : item.unit,
              unitPrice: savedMatch.rate,
              priceUncertain: false,
            };
          }

          return {
            id: createItemId(),
            name: item.name,
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice,
            priceUncertain: item.priceUncertain,
          };
        });

        setItems((prev) => (appendMode ? [...prev, ...newItems] : newItems));

        if (typeof data.discountPercent === "number" && data.discountPercent > 0) {
          setDiscountMode("percent");
          setDiscountValue(data.discountPercent);
        } else if (typeof data.discountFlat === "number" && data.discountFlat > 0) {
          setDiscountMode("flat");
          setDiscountValue(data.discountFlat);
        }

        if (typeof data.gstPercent === "number" && data.gstPercent >= 0) {
          setGstPercent(data.gstPercent);
        }

        if (data.customerNote && !customerName.trim()) {
          setCustomerName(data.customerNote);
        }

        setBillTimestamp(formatReceiptTimestamp());
        const autoNote =
          autoFilledCount > 0 ? ` (${autoFilledCount} auto-rated from Shop Setup)` : "";
        setStatusNotice(
          `Added ${newItems.length} ${newItems.length === 1 ? "item" : "items"} to Bill #${billNumberStr}${autoNote}`
        );
      } catch {
        setApiError(
          "Could not reach the billing server. Check your connection and try again."
        );
      } finally {
        setIsExtracting(false);
      }
    },
    [appendMode, billNumberStr, customerName, language, shop.defaultItemRates]
  );

  const handleFinalSpeech = useCallback(
    (spokenText: string) => {
      const cleanSpoken = spokenText.trim();
      if (!cleanSpoken) return;

      setOrderText((prev) => {
        const cleanPrev = prev.trim();
        if (!cleanPrev) return cleanSpoken;
        if (cleanPrev.toLowerCase().endsWith(cleanSpoken.toLowerCase())) {
          return cleanPrev;
        }
        return `${cleanPrev}, ${cleanSpoken}`;
      });

      if (autoExtractOnStop) {
        void extractOrder(cleanSpoken);
      }
    },
    [autoExtractOnStop, extractOrder]
  );

  const {
    isSupported: isMicSupported,
    isListening,
    isBlocked: isMicBlocked,
    interimText,
    micError,
    setMicError,
    toggleListening,
  } = useSpeechOrder({
    language,
    onFinalTranscript: handleFinalSpeech,
  });

  const handleUpdateItem = useCallback(
    (id: string, patch: Partial<BillItem>) => {
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const updated: BillItem = { ...item, ...patch };

          // Auto-fill saved rate if name changed and rate hasn't been manually entered yet
          if (
            patch.name !== undefined &&
            patch.unitPrice === undefined &&
            (updated.unitPrice === 0 || updated.priceUncertain)
          ) {
            const matched = findSavedRateForItem(patch.name, shop.defaultItemRates);
            if (matched) {
              updated.unitPrice = matched.rate;
              updated.unit = matched.unit;
              updated.priceUncertain = false;
            }
          }

          return updated;
        })
      );
    },
    [shop.defaultItemRates]
  );

  const handleRemoveItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleAddEmptyItem = useCallback(() => {
    setItems((prev) => [
      ...prev,
      {
        id: createItemId(),
        name: "",
        quantity: 1,
        unit: "pcs",
        unitPrice: 0,
        priceUncertain: true,
      },
    ]);
  }, []);

  const summary = useMemo(
    () => calculateBillSummary(items, discountMode, discountValue, gstPercent, gstMode),
    [items, discountMode, discountValue, gstPercent, gstMode]
  );

  const handleNextCustomer = useCallback(() => {
    if (items.length > 0) {
      setBillNumberCounter((n) => n + 1);
    }
    setItems([]);
    setOrderText("");
    setDiscountMode("percent");
    setDiscountValue(0);
    setGstPercent(shop.defaultGstPercent);
    setCustomerName("");
    setPaymentMethod("Cash");
    setApiError(null);
    setBillTimestamp(formatReceiptTimestamp());
    setActiveView("billing");
    setStatusNotice("Cleared for next customer");
  }, [items.length, shop.defaultGstPercent]);

  const receiptExportPayload = useMemo(
    () => ({
      billNumber: billNumberStr,
      timestamp: billTimestamp,
      customerName,
      paymentMethod,
      shop,
      items,
      discountMode,
      discountValue,
      gstPercent,
      gstMode,
      summary,
    }),
    [
      billNumberStr,
      billTimestamp,
      customerName,
      paymentMethod,
      shop,
      items,
      discountMode,
      discountValue,
      gstPercent,
      gstMode,
      summary,
    ]
  );

  const handlePrintReceipt = useCallback(() => {
    setBillTimestamp(formatReceiptTimestamp());
    window.print();
  }, []);

  const handleDownloadPng = useCallback(() => {
    downloadReceiptPng(receiptExportPayload);
    setStatusNotice(`Saved BolBill-${billNumberStr}.png`);
  }, [billNumberStr, receiptExportPayload]);

  const handleDownloadText = useCallback(() => {
    downloadReceiptText(receiptExportPayload);
    setStatusNotice(`Saved BolBill-${billNumberStr}.txt`);
  }, [billNumberStr, receiptExportPayload]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 overflow-x-hidden">
      {/* 3-Zone Top Navigation Bar */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-6 md:gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveView("billing")}
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            BolBill
          </button>

          {/* Zone 2: Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-3 sm:gap-6 text-xs sm:text-sm font-medium min-w-0"
          >
            <button
              type="button"
              onClick={() => setActiveView("billing")}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeView === "billing"
                  ? "text-slate-900 border-emerald-600"
                  : "text-slate-500 border-transparent hover:text-slate-900"
              }`}
            >
              <span className="sm:hidden">Counter</span>
              <span className="hidden sm:inline">Billing Counter</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView("receipt")}
              className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeView === "receipt"
                  ? "text-slate-900 border-emerald-600"
                  : "text-slate-500 border-transparent hover:text-slate-900"
              }`}
            >
              Receipt
            </button>
            <button
              type="button"
              onClick={() => setIsShopModalOpen(true)}
              className="py-1.5 text-slate-500 hover:text-slate-900 border-b-2 border-transparent transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="sm:hidden">Shop</span>
              <span className="hidden sm:inline">Shop Setup</span>
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleNextCustomer}
              className="min-h-[36px] sm:min-h-[38px] px-2.5 sm:px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="sm:hidden">New Bill</span>
              <span className="hidden sm:inline">Next Customer</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6">
        {/* Quiet Context Strip */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 mb-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-700">{shop.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Bill #{billNumberStr}</span>
            <span aria-hidden="true">·</span>
            <span>{billTimestamp}</span>
          </div>

          {statusNotice && (
            <span className="font-medium text-emerald-700" role="status">
              {statusNotice}
            </span>
          )}
        </div>

        {activeView === "billing" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Voice Input + Editable Bill Table */}
            <div className="no-print lg:col-span-7 space-y-5">
              <VoiceCaptureCard
                language={language}
                onLanguageChange={setLanguage}
                orderText={orderText}
                onOrderTextChange={setOrderText}
                interimText={interimText}
                isListening={isListening}
                isMicSupported={isMicSupported}
                isMicBlocked={isMicBlocked}
                micError={micError}
                onDismissMicError={() => setMicError(null)}
                apiError={apiError}
                onDismissApiError={() => setApiError(null)}
                isExtracting={isExtracting}
                autoExtractOnStop={autoExtractOnStop}
                onToggleAutoExtract={setAutoExtractOnStop}
                appendMode={appendMode}
                onToggleAppendMode={setAppendMode}
                onToggleMic={toggleListening}
                onExtract={(overrideText) =>
                  void extractOrder(overrideText !== undefined ? overrideText : orderText)
                }
              />

              <BillTable
                items={items}
                billNumber={billNumberStr}
                savedRates={shop.defaultItemRates}
                onUpdateItem={handleUpdateItem}
                onRemoveItem={handleRemoveItem}
                onAddEmptyItem={handleAddEmptyItem}
                isExtracting={isExtracting}
              />
            </div>

            {/* Right Column: Tax/Discount Summary + Live Receipt */}
            <div className="lg:col-span-5 space-y-5">
              <div className="no-print">
                <BillingSummaryPanel
                  summary={summary}
                  itemCount={items.length}
                  discountMode={discountMode}
                  onDiscountModeChange={setDiscountMode}
                  discountValue={discountValue}
                  onDiscountValueChange={setDiscountValue}
                  gstPercent={gstPercent}
                  onGstPercentChange={setGstPercent}
                  gstMode={gstMode}
                  onGstModeChange={setGstMode}
                  customerName={customerName}
                  onCustomerNameChange={setCustomerName}
                  paymentMethod={paymentMethod}
                  onPaymentMethodChange={setPaymentMethod}
                  onPrintReceipt={handlePrintReceipt}
                  onDownloadPng={handleDownloadPng}
                  onDownloadText={handleDownloadText}
                  onNextCustomer={handleNextCustomer}
                />
              </div>

              {/* Live Receipt Preview (Always in DOM for instant printing) */}
              <div className="hidden lg:block print:block">
                <ReceiptPreview
                  billNumber={billNumberStr}
                  timestamp={billTimestamp}
                  customerName={customerName}
                  paymentMethod={paymentMethod}
                  shop={shop}
                  items={items}
                  discountMode={discountMode}
                  discountValue={discountValue}
                  gstPercent={gstPercent}
                  gstMode={gstMode}
                  summary={summary}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-lg mx-auto">
            <ReceiptPreview
              billNumber={billNumberStr}
              timestamp={billTimestamp}
              customerName={customerName}
              paymentMethod={paymentMethod}
              shop={shop}
              items={items}
              discountMode={discountMode}
              discountValue={discountValue}
              gstPercent={gstPercent}
              gstMode={gstMode}
              summary={summary}
              showActions
              onPrintReceipt={handlePrintReceipt}
              onDownloadPng={handleDownloadPng}
              onDownloadText={handleDownloadText}
            />
          </div>
        )}
      </main>

      {isShopModalOpen && (
        <ShopSettingsModal
          isOpen={isShopModalOpen}
          shop={shop}
          nextBillNumber={billNumberCounter}
          onClose={() => setIsShopModalOpen(false)}
          onSave={(updatedShop, updatedBillNum) => {
            setShop(updatedShop);
            setBillNumberCounter(updatedBillNum);
            setGstPercent(updatedShop.defaultGstPercent);
            setItems((prev) =>
              prev.map((item) => {
                if (item.unitPrice > 0 && !item.priceUncertain) return item;
                const matched = findSavedRateForItem(
                  item.name,
                  updatedShop.defaultItemRates
                );
                if (!matched) return item;
                return {
                  ...item,
                  unitPrice: matched.rate,
                  unit: item.unit === "pcs" && matched.unit ? matched.unit : item.unit,
                  priceUncertain: false,
                };
              })
            );
            setStatusNotice("Shop profile & default rates saved");
          }}
        />
      )}
    </div>
  );
}
