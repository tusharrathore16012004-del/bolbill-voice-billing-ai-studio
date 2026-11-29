import React from "react";
import { Download, FileText, Printer, RotateCcw } from "lucide-react";
import type {
  BillSummary,
  DiscountMode,
  GstMode,
  PaymentMethod,
} from "../types";
import { formatINR } from "../utils/billing";

interface BillingSummaryPanelProps {
  summary: BillSummary;
  itemCount: number;
  discountMode: DiscountMode;
  onDiscountModeChange: (mode: DiscountMode) => void;
  discountValue: number;
  onDiscountValueChange: (val: number) => void;
  gstPercent: number;
  onGstPercentChange: (pct: number) => void;
  gstMode: GstMode;
  onGstModeChange: (mode: GstMode) => void;
  customerName: string;
  onCustomerNameChange: (name: string) => void;
  paymentMethod: PaymentMethod;
  onPaymentMethodChange: (method: PaymentMethod) => void;
  onPrintReceipt: () => void;
  onDownloadPng: () => void;
  onDownloadText: () => void;
  onNextCustomer: () => void;
}

const GST_PRESETS = [0, 5, 12, 18];
const PAYMENT_METHODS: PaymentMethod[] = ["Cash", "UPI", "Card"];

export const BillingSummaryPanel: React.FC<BillingSummaryPanelProps> = ({
  summary,
  itemCount,
  discountMode,
  onDiscountModeChange,
  discountValue,
  onDiscountValueChange,
  gstPercent,
  onGstPercentChange,
  gstMode,
  onGstModeChange,
  customerName,
  onCustomerNameChange,
  paymentMethod,
  onPaymentMethodChange,
  onPrintReceipt,
  onDownloadPng,
  onDownloadText,
  onNextCustomer,
}) => {
  const halfGst = Number((gstPercent / 2).toFixed(2));

  return (
    <section
      aria-label="Bill totals, discount, and GST controls"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Totals & Tax Summary
        </h2>
        <span className="text-xs text-slate-500 tabular-nums">
          {itemCount} {itemCount === 1 ? "line" : "lines"}
        </span>
      </div>

      {/* Discount Controls */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="discount-input"
            className="text-xs font-medium text-slate-600"
          >
            Discount
          </label>
          <div
            role="group"
            aria-label="Discount type"
            className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md"
          >
            <button
              type="button"
              onClick={() => onDiscountModeChange("percent")}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                discountMode === "percent"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              %
            </button>
            <button
              type="button"
              onClick={() => onDiscountModeChange("flat")}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                discountMode === "flat"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              ₹ Flat
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            id="discount-input"
            type="number"
            min="0"
            step="any"
            value={discountValue === 0 ? "" : discountValue}
            placeholder={discountMode === "percent" ? "0 %" : "0 ₹"}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              onDiscountValueChange(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0);
            }}
            className="w-28 min-h-[38px] px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
          />
          {discountMode === "percent" && (
            <div className="flex items-center gap-1">
              {[0, 5, 10].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => onDiscountValueChange(pct)}
                  className={`px-2.5 py-1.5 text-xs font-mono tabular-nums rounded-md transition-colors cursor-pointer ${
                    discountValue === pct
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* GST Controls */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600">GST Rate</span>
          <div
            role="group"
            aria-label="GST calculation mode"
            className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md"
          >
            <button
              type="button"
              onClick={() => onGstModeChange("exclusive")}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                gstMode === "exclusive"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              + Add GST
            </button>
            <button
              type="button"
              onClick={() => onGstModeChange("inclusive")}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                gstMode === "inclusive"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Incl. in MRP
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {GST_PRESETS.map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => onGstPercentChange(rate)}
              className={`min-h-[36px] px-3 py-1.5 text-xs font-mono tabular-nums rounded-lg transition-colors cursor-pointer ${
                gstPercent === rate
                  ? "bg-slate-900 text-white font-semibold"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {rate}%
            </button>
          ))}
          <input
            type="number"
            min="0"
            max="100"
            step="any"
            aria-label="Custom GST percentage"
            value={GST_PRESETS.includes(gstPercent) ? "" : gstPercent}
            placeholder="Custom %"
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              onGstPercentChange(Number.isFinite(parsed) && parsed >= 0 ? Math.min(100, parsed) : 0);
            }}
            className="w-24 min-h-[36px] px-2.5 py-1 text-xs font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Customer & Payment Method */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div>
          <label
            htmlFor="customer-name-input"
            className="block text-xs font-medium text-slate-600 mb-1"
          >
            Customer (Optional)
          </label>
          <input
            id="customer-name-input"
            type="text"
            value={customerName}
            onChange={(e) => onCustomerNameChange(e.target.value)}
            placeholder="Walk-in customer"
            className="w-full min-h-[38px] px-3 py-1.5 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-600 mb-1">
            Payment Mode
          </span>
          <div
            role="group"
            aria-label="Payment method"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg"
          >
            {PAYMENT_METHODS.map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => onPaymentMethodChange(method)}
                className={`min-h-[30px] py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  paymentMethod === method
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {method}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Breakdown Ledger */}
      <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
        <div className="flex items-center justify-between text-slate-600">
          <span>Items Subtotal</span>
          <span className="font-mono tabular-nums font-medium text-slate-900">
            {formatINR(summary.itemsSubtotal)}
          </span>
        </div>

        {summary.discountAmount > 0 && (
          <div className="flex items-center justify-between text-emerald-700">
            <span>
              Discount {discountMode === "percent" ? `(${discountValue}%)` : ""}
            </span>
            <span className="font-mono tabular-nums font-medium">
              -{formatINR(summary.discountAmount)}
            </span>
          </div>
        )}

        {gstPercent > 0 && (
          <>
            <div className="flex items-center justify-between text-slate-500 text-xs">
              <span>
                CGST ({halfGst}%){gstMode === "inclusive" ? " · included" : ""}
              </span>
              <span className="font-mono tabular-nums">
                {formatINR(summary.cgstAmount)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-500 text-xs">
              <span>
                SGST ({halfGst}%){gstMode === "inclusive" ? " · included" : ""}
              </span>
              <span className="font-mono tabular-nums">
                {formatINR(summary.sgstAmount)}
              </span>
            </div>
          </>
        )}

        <div className="flex items-baseline justify-between border-t border-slate-200 pt-3">
          <span className="font-display text-base font-bold text-slate-900">
            Grand Total
          </span>
          <span className="font-mono tabular-nums text-3xl font-bold text-slate-900 tracking-tight">
            {formatINR(summary.grandTotal)}
          </span>
        </div>
      </div>

      {/* Receipt & Reset Actions */}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          disabled={itemCount === 0}
          onClick={onPrintReceipt}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
        >
          <Printer className="w-4 h-4" />
          <span>Print Bill</span>
        </button>

        <button
          type="button"
          disabled={itemCount === 0}
          onClick={onDownloadPng}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" />
          <span>Save PNG</span>
        </button>

        <button
          type="button"
          disabled={itemCount === 0}
          onClick={onDownloadText}
          className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
        >
          <FileText className="w-4 h-4" />
          <span>Save Text</span>
        </button>

        <button
          type="button"
          onClick={onNextCustomer}
          className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Next Customer</span>
        </button>
      </div>
    </section>
  );
};
