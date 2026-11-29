import React from "react";
import { AlertTriangle, Minus, Plus, Trash2 } from "lucide-react";
import type { BillItem, SavedItemRate } from "../types";
import { calculateItemSubtotal, formatINR } from "../utils/billing";

interface BillTableProps {
  items: BillItem[];
  billNumber: string;
  savedRates: SavedItemRate[];
  onUpdateItem: (id: string, patch: Partial<BillItem>) => void;
  onRemoveItem: (id: string) => void;
  onAddEmptyItem: () => void;
  isExtracting: boolean;
}

const UNIT_OPTIONS = ["pcs", "kg", "g", "L", "ml", "pack", "plate", "bottle", "box", "dozen"];

export const BillTable: React.FC<BillTableProps> = ({
  items,
  billNumber,
  savedRates,
  onUpdateItem,
  onRemoveItem,
  onAddEmptyItem,
  isExtracting,
}) => {
  const missingPriceCount = items.filter((i) => i.priceUncertain || i.unitPrice === 0).length;

  return (
    <section
      aria-label="Editable bill items"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      {savedRates.length > 0 && (
        <datalist id="bolbill-saved-items">
          {savedRates.map((entry) => (
            <option key={entry.id} value={entry.name}>
              {`${formatINR(entry.rate)} / ${entry.unit}`}
            </option>
          ))}
        </datalist>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="font-display text-base font-semibold text-slate-900">Bill Items</h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {items.length} {items.length === 1 ? "item" : "items"} · Bill #{billNumber}
          </span>
          {missingPriceCount > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
              <AlertTriangle className="w-3.5 h-3.5" />
              {missingPriceCount} {missingPriceCount === 1 ? "item needs" : "items need"} ₹ rate
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onAddEmptyItem}
          className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Item</span>
        </button>
      </div>

      {/* Loading skeleton when extracting into an empty bill */}
      {isExtracting && items.length === 0 ? (
        <div className="p-5 space-y-3" aria-busy="true" aria-label="Extracting bill items">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-10 rounded-lg bg-slate-100 animate-pulse"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">No items on this bill yet</p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Tap Speak Order above, try a sample phrase, or add an item manually to start billing.
          </p>
          <button
            type="button"
            onClick={onAddEmptyItem}
            className="mt-4 min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add First Item</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 pl-5 pr-2 w-10">#</th>
                  <th className="py-2.5 px-2">Item Name</th>
                  <th className="py-2.5 px-2 w-36">Qty</th>
                  <th className="py-2.5 px-2 w-24">Unit</th>
                  <th className="py-2.5 px-2 w-32 text-right">Rate (₹)</th>
                  <th className="py-2.5 px-2 w-32 text-right">Subtotal</th>
                  <th className="py-2.5 pl-2 pr-4 w-12 text-right">
                    <span className="sr-only">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((item, idx) => {
                  const subtotal = calculateItemSubtotal(item);
                  const needsRate = item.priceUncertain || item.unitPrice === 0;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-2.5 pl-5 pr-2 text-xs font-mono text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="text"
                          list={savedRates.length > 0 ? "bolbill-saved-items" : undefined}
                          value={item.name}
                          aria-label={`Item ${idx + 1} name`}
                          onChange={(e) => onUpdateItem(item.id, { name: e.target.value })}
                          placeholder="Item name"
                          className="w-full min-h-[36px] px-2.5 py-1 text-sm font-medium text-slate-900 bg-transparent border border-transparent hover:border-slate-200 focus:bg-white focus:border-emerald-500 rounded-md focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <div className="inline-flex items-center border border-slate-200 rounded-md bg-white overflow-hidden">
                          <button
                            type="button"
                            aria-label={`Decrease quantity of ${item.name || "item"}`}
                            onClick={() => {
                              const step = item.quantity <= 1 && item.quantity > 0.25 ? 0.5 : 1;
                              const next = Math.max(0.25, Math.round((item.quantity - step) * 1000) / 1000);
                              onUpdateItem(item.id, { quantity: next });
                            }}
                            className="w-8 h-8 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            aria-label={`Quantity of ${item.name || "item"}`}
                            value={item.quantity}
                            onChange={(e) => {
                              const parsed = parseFloat(e.target.value);
                              onUpdateItem(item.id, {
                                quantity: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                              });
                            }}
                            className="w-14 h-8 text-center text-sm font-mono tabular-nums text-slate-900 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <button
                            type="button"
                            aria-label={`Increase quantity of ${item.name || "item"}`}
                            onClick={() => {
                              const next = Math.round((item.quantity + 1) * 1000) / 1000;
                              onUpdateItem(item.id, { quantity: next });
                            }}
                            className="w-8 h-8 flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="py-2 px-2">
                        <select
                          aria-label={`Unit for ${item.name || "item"}`}
                          value={UNIT_OPTIONS.includes(item.unit) ? item.unit : "custom"}
                          onChange={(e) => {
                            if (e.target.value !== "custom") {
                              onUpdateItem(item.id, { unit: e.target.value });
                            }
                          }}
                          className="w-full min-h-[36px] px-2 py-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-emerald-500"
                        >
                          {UNIT_OPTIONS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                          {!UNIT_OPTIONS.includes(item.unit) && (
                            <option value="custom">{item.unit}</option>
                          )}
                        </select>
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          aria-label={`Unit price in rupees for ${item.name || "item"}`}
                          value={item.unitPrice === 0 && item.priceUncertain ? "" : item.unitPrice}
                          placeholder="Enter ₹"
                          onChange={(e) => {
                            const raw = e.target.value;
                            const parsed = raw === "" ? 0 : parseFloat(raw);
                            onUpdateItem(item.id, {
                              unitPrice: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                              priceUncertain: raw === "" || parsed === 0,
                            });
                          }}
                          className={`w-full min-h-[36px] px-2.5 py-1 text-right text-sm font-mono tabular-nums rounded-md border focus:outline-none ${
                            needsRate
                              ? "border-amber-300 bg-amber-50/70 text-amber-950 placeholder:text-amber-600 focus:border-amber-500"
                              : "border-slate-200 bg-white text-slate-900 focus:border-emerald-500"
                          }`}
                        />
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatINR(subtotal)}
                      </td>
                      <td className="py-2 pl-2 pr-4 text-right">
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          aria-label={`Remove ${item.name || "item"}`}
                          className="w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Touch-Friendly Card List */}
          <div className="md:hidden divide-y divide-slate-200">
            {items.map((item, idx) => {
              const subtotal = calculateItemSubtotal(item);
              const needsRate = item.priceUncertain || item.unitPrice === 0;
              return (
                <div key={item.id} className="p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-slate-400 tabular-nums w-5 shrink-0">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      list={savedRates.length > 0 ? "bolbill-saved-items" : undefined}
                      value={item.name}
                      aria-label={`Item ${idx + 1} name`}
                      onChange={(e) => onUpdateItem(item.id, { name: e.target.value })}
                      placeholder="Item name"
                      className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-sm font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label={`Remove ${item.name || "item"}`}
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-end justify-between gap-3 pl-7">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Quantity & Unit
                      </label>
                      <div className="flex items-center gap-1.5">
                        <div className="inline-flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => {
                              const next = Math.max(0.25, Math.round((item.quantity - 1) * 1000) / 1000);
                              onUpdateItem(item.id, { quantity: next });
                            }}
                            className="w-10 h-11 flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            value={item.quantity}
                            onChange={(e) => {
                              const parsed = parseFloat(e.target.value);
                              onUpdateItem(item.id, {
                                quantity: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                              });
                            }}
                            className="w-11 h-11 text-center text-sm font-mono tabular-nums text-slate-900 focus:outline-none"
                          />
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => {
                              const next = Math.round((item.quantity + 1) * 1000) / 1000;
                              onUpdateItem(item.id, { quantity: next });
                            }}
                            className="w-10 h-11 flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                        <select
                          value={UNIT_OPTIONS.includes(item.unit) ? item.unit : "custom"}
                          onChange={(e) => {
                            if (e.target.value !== "custom") {
                              onUpdateItem(item.id, { unit: e.target.value });
                            }
                          }}
                          className="h-11 px-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
                        >
                          {UNIT_OPTIONS.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                          {!UNIT_OPTIONS.includes(item.unit) && (
                            <option value="custom">{item.unit}</option>
                          )}
                        </select>
                      </div>
                    </div>

                    <div className="flex-1 min-w-[128px]">
                      <label className="block text-[11px] font-medium text-slate-500 mb-1 truncate">
                        Rate (₹) · <span className="font-mono font-semibold text-slate-900">{formatINR(subtotal)}</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={item.unitPrice === 0 && item.priceUncertain ? "" : item.unitPrice}
                        placeholder="Enter ₹ rate"
                        onChange={(e) => {
                          const raw = e.target.value;
                          const parsed = raw === "" ? 0 : parseFloat(raw);
                          onUpdateItem(item.id, {
                            unitPrice: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                            priceUncertain: raw === "" || parsed === 0,
                          });
                        }}
                        className={`w-full h-11 px-3 text-right text-sm font-mono tabular-nums rounded-lg border focus:outline-none ${
                          needsRate
                            ? "border-amber-300 bg-amber-50/70 text-amber-950 placeholder:text-amber-600"
                            : "border-slate-200 bg-white text-slate-900 focus:border-emerald-500"
                        }`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
