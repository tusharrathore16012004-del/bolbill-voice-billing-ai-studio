import React from "react";
import { Download, FileText, Printer } from "lucide-react";
import type {
  BillItem,
  BillSummary,
  DiscountMode,
  GstMode,
  PaymentMethod,
  ShopProfile,
} from "../types";
import { calculateItemSubtotal, formatINR, formatQty } from "../utils/billing";

interface ReceiptPreviewProps {
  billNumber: string;
  timestamp: string;
  customerName: string;
  paymentMethod: PaymentMethod;
  shop: ShopProfile;
  items: BillItem[];
  discountMode: DiscountMode;
  discountValue: number;
  gstPercent: number;
  gstMode: GstMode;
  summary: BillSummary;
  showActions?: boolean;
  onPrintReceipt?: () => void;
  onDownloadPng?: () => void;
  onDownloadText?: () => void;
}

export const ReceiptPreview: React.FC<ReceiptPreviewProps> = ({
  billNumber,
  timestamp,
  customerName,
  paymentMethod,
  shop,
  items,
  discountMode,
  discountValue,
  gstPercent,
  gstMode,
  summary,
  showActions = false,
  onPrintReceipt,
  onDownloadPng,
  onDownloadText,
}) => {
  const halfGst = Number((gstPercent / 2).toFixed(2));

  return (
    <div className="space-y-4">
      {showActions && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-4 py-3">
          <div className="text-xs text-slate-600">
            Ready to print or save receipt #{billNumber}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={items.length === 0}
              onClick={onPrintReceipt}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Receipt</span>
            </button>
            <button
              type="button"
              disabled={items.length === 0}
              onClick={onDownloadPng}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save PNG</span>
            </button>
            <button
              type="button"
              disabled={items.length === 0}
              onClick={onDownloadText}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Save TXT</span>
            </button>
          </div>
        </div>
      )}

      <article
        aria-label="Printable customer receipt"
        className="print-only-container bg-white border border-slate-200 rounded-xl overflow-hidden max-w-md mx-auto"
      >
        <div className="h-1.5 bg-slate-900" />
        <div className="p-5 sm:p-6">
          {/* Shop Header */}
          <header className="text-center space-y-1 pb-4 border-b border-dashed border-slate-300">
            <h3 className="font-display text-lg font-bold text-slate-900 tracking-tight">
              {shop.name || "Your Shop Name"}
            </h3>
            {shop.tagline && (
              <p className="text-xs text-slate-500">{shop.tagline}</p>
            )}
            {shop.address && (
              <p className="text-xs text-slate-500">{shop.address}</p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              {shop.phone && <span>Tel: {shop.phone}</span>}
              {shop.phone && shop.gstin && <span aria-hidden="true">·</span>}
              {shop.gstin && (
                <span className="font-mono text-[11px]">GSTIN: {shop.gstin}</span>
              )}
            </div>
          </header>

          {/* Bill Meta */}
          <div className="py-3 border-b border-dashed border-slate-300 text-xs space-y-1">
            <div className="flex items-center justify-between font-mono text-slate-700">
              <span className="font-semibold">BILL #{billNumber}</span>
              <span>{paymentMethod.toUpperCase()}</span>
            </div>
            <div className="flex items-center justify-between text-slate-500">
              <span>{timestamp}</span>
              {customerName.trim() && (
                <span className="text-slate-700 font-medium truncate max-w-[160px]">
                  {customerName.trim()}
                </span>
              )}
            </div>
          </div>

          {/* Line Items */}
          <div className="py-3 border-b border-dashed border-slate-300">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 pb-2 border-b border-slate-100">
              <span>ITEM</span>
              <span>AMOUNT</span>
            </div>

            {items.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                Items added to the bill will appear here.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {items.map((item) => {
                  const subtotal = calculateItemSubtotal(item);
                  return (
                    <li key={item.id} className="py-2 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 break-words">
                          {item.name || "Unnamed Item"}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                          {formatQty(item.quantity)} {item.unit} × {formatINR(item.unitPrice)}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatINR(subtotal)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Totals */}
          <div className="pt-3 space-y-1.5 text-xs">
            <div className="flex items-center justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums text-slate-900">
                {formatINR(summary.itemsSubtotal)}
              </span>
            </div>

            {summary.discountAmount > 0 && (
              <div className="flex items-center justify-between text-emerald-700">
                <span>
                  Discount {discountMode === "percent" ? `(${discountValue}%)` : ""}
                </span>
                <span className="font-mono tabular-nums">
                  -{formatINR(summary.discountAmount)}
                </span>
              </div>
            )}

            {gstPercent > 0 && (
              <>
                <div className="flex items-center justify-between text-slate-500">
                  <span>
                    CGST {halfGst}%{gstMode === "inclusive" ? " (incl.)" : ""}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatINR(summary.cgstAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span>
                    SGST {halfGst}%{gstMode === "inclusive" ? " (incl.)" : ""}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatINR(summary.sgstAmount)}
                  </span>
                </div>
              </>
            )}

            <div className="flex items-baseline justify-between border-t-2 border-slate-900 pt-2.5 mt-2">
              <span className="font-display text-sm font-bold text-slate-900">
                Grand Total
              </span>
              <span className="font-mono tabular-nums text-lg font-bold text-slate-900">
                {formatINR(summary.grandTotal)}
              </span>
            </div>
          </div>

          <footer className="mt-5 pt-3 border-t border-dashed border-slate-300 text-center space-y-0.5">
            <p className="text-xs font-medium text-slate-600">
              Thank you for shopping with us!
            </p>
            <p className="text-[11px] text-slate-400">Billed with BolBill</p>
          </footer>
        </div>
      </article>
    </div>
  );
};
