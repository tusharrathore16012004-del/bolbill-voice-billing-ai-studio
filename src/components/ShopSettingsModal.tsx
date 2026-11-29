import React, { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import type { SavedItemRate, ShopProfile } from "../types";

interface ShopSettingsModalProps {
  isOpen: boolean;
  shop: ShopProfile;
  nextBillNumber: number;
  onClose: () => void;
  onSave: (updatedShop: ShopProfile, updatedNextBillNumber: number) => void;
}

const RATE_UNIT_OPTIONS = ["kg", "L", "pcs", "pack", "g", "ml", "plate", "bottle", "box", "dozen"];

function createRateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `rate_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export const ShopSettingsModal: React.FC<ShopSettingsModalProps> = ({
  isOpen,
  shop,
  nextBillNumber,
  onClose,
  onSave,
}) => {
  const [form, setForm] = useState<ShopProfile>(() => ({
    ...shop,
    defaultItemRates: Array.isArray(shop.defaultItemRates) ? shop.defaultItemRates : [],
  }));
  const [billNum, setBillNum] = useState<number>(nextBillNumber);
  const [newItemName, setNewItemName] = useState("");
  const [newItemUnit, setNewItemUnit] = useState("kg");
  const [newItemRate, setNewItemRate] = useState("");

  if (!isOpen) return null;

  const handleAddRate = () => {
    const trimmedName = newItemName.trim();
    const parsedRate = parseFloat(newItemRate);
    if (!trimmedName || !Number.isFinite(parsedRate) || parsedRate <= 0) return;

    const newEntry: SavedItemRate = {
      id: createRateId(),
      name: trimmedName,
      unit: newItemUnit || "pcs",
      rate: Math.round(parsedRate * 100) / 100,
    };

    setForm((prev) => ({
      ...prev,
      defaultItemRates: [...prev.defaultItemRates, newEntry],
    }));
    setNewItemName("");
    setNewItemRate("");
  };

  const handleUpdateRate = (id: string, patch: Partial<SavedItemRate>) => {
    setForm((prev) => ({
      ...prev,
      defaultItemRates: prev.defaultItemRates.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));
  };

  const handleRemoveRate = (id: string) => {
    setForm((prev) => ({
      ...prev,
      defaultItemRates: prev.defaultItemRates.filter((item) => item.id !== id),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Also include pending draft row if user typed both item name & rate without clicking + Add
    let finalRates = form.defaultItemRates.filter(
      (entry) => entry.name.trim().length > 0 && entry.rate > 0
    );
    const pendingName = newItemName.trim();
    const pendingRate = parseFloat(newItemRate);
    if (pendingName && Number.isFinite(pendingRate) && pendingRate > 0) {
      finalRates = [
        ...finalRates,
        {
          id: createRateId(),
          name: pendingName,
          unit: newItemUnit || "pcs",
          rate: Math.round(pendingRate * 100) / 100,
        },
      ];
    }

    onSave(
      {
        ...form,
        name: form.name.trim() || "Shree Ganesh Kirana & Mart",
        defaultGstPercent: Math.max(0, Math.min(100, Number(form.defaultGstPercent) || 0)),
        defaultItemRates: finalRates,
      },
      Math.max(1, Math.floor(Number(billNum) || 1001))
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-settings-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-4"
    >
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
          <h2 id="shop-settings-title" className="font-display text-base font-bold text-slate-900">
            Shop & Default Rate Setup
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shop settings"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto">
          {/* Shop Identity */}
          <div className="space-y-3.5">
            <div>
              <label htmlFor="shop-name" className="block text-xs font-medium text-slate-700 mb-1">
                Shop / Business Name
              </label>
              <input
                id="shop-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="shop-tagline" className="block text-xs font-medium text-slate-700 mb-1">
                  Subtitle / Tagline (Optional)
                </label>
                <input
                  id="shop-tagline"
                  type="text"
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  placeholder="Fresh Groceries & Essentials"
                  className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="shop-address" className="block text-xs font-medium text-slate-700 mb-1">
                  Address (Optional)
                </label>
                <input
                  id="shop-address"
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Shop 14, Main Market"
                  className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="shop-phone" className="block text-xs font-medium text-slate-700 mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  id="shop-phone"
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full min-h-[40px] px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="shop-gstin" className="block text-xs font-medium text-slate-700 mb-1">
                  GSTIN (Optional)
                </label>
                <input
                  id="shop-gstin"
                  type="text"
                  value={form.gstin}
                  onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                  placeholder="08ABCDE1234F1Z5"
                  className="w-full min-h-[40px] px-3 py-2 text-sm font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="default-gst" className="block text-xs font-medium text-slate-700 mb-1">
                  Default GST (%)
                </label>
                <input
                  id="default-gst"
                  type="number"
                  min="0"
                  max="100"
                  step="any"
                  value={form.defaultGstPercent}
                  onChange={(e) =>
                    setForm({ ...form, defaultGstPercent: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="next-bill-num" className="block text-xs font-medium text-slate-700 mb-1">
                  Current Bill #
                </label>
                <input
                  id="next-bill-num"
                  type="number"
                  min="1"
                  value={billNum}
                  onChange={(e) => setBillNum(parseInt(e.target.value, 10) || 1)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Default Item Rates */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Default Item Rates (₹)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Saved rates auto-fill when an item is spoken or added without a price. Separate aliases with commas (e.g. Sugar, Chini).
              </p>
            </div>

            {form.defaultItemRates.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {form.defaultItemRates.map((entry) => (
                  <div
                    key={entry.id}
                    className="grid grid-cols-12 gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={entry.name}
                      aria-label="Saved item name"
                      onChange={(e) => handleUpdateRate(entry.id, { name: e.target.value })}
                      placeholder="Item name (e.g. Sugar, Chini)"
                      className="col-span-6 min-h-[38px] px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                    <select
                      value={RATE_UNIT_OPTIONS.includes(entry.unit) ? entry.unit : "pcs"}
                      aria-label="Saved item unit"
                      onChange={(e) => handleUpdateRate(entry.id, { unit: e.target.value })}
                      className="col-span-2 min-h-[38px] px-1.5 py-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
                    >
                      {RATE_UNIT_OPTIONS.map((u) => (
                        <option key={u} value={u}>
                          /{u}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={entry.rate || ""}
                      aria-label="Saved item rate in rupees"
                      onChange={(e) => {
                        const parsed = parseFloat(e.target.value);
                        handleUpdateRate(entry.id, {
                          rate: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                        });
                      }}
                      placeholder="₹"
                      className="col-span-3 min-h-[38px] px-2.5 py-1.5 text-right text-xs font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveRate(entry.id)}
                      aria-label={`Delete saved rate for ${entry.name}`}
                      className="col-span-1 h-9 inline-flex items-center justify-center text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Add New Default Item Rate */}
            <div className="grid grid-cols-12 gap-2 items-center pt-1">
              <input
                type="text"
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddRate();
                  }
                }}
                placeholder="Add item (e.g. Sugar, Chini)"
                className="col-span-5 min-h-[38px] px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:border-emerald-500 focus:outline-none"
              />
              <select
                value={newItemUnit}
                onChange={(e) => setNewItemUnit(e.target.value)}
                aria-label="New item unit"
                className="col-span-2 min-h-[38px] px-1.5 py-1.5 text-xs text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-500"
              >
                {RATE_UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    /{u}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                step="any"
                value={newItemRate}
                onChange={(e) => setNewItemRate(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddRate();
                  }
                }}
                placeholder="Rate ₹"
                className="col-span-3 min-h-[38px] px-2.5 py-1.5 text-right text-xs font-mono tabular-nums text-slate-900 bg-white border border-slate-200 rounded-lg focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddRate}
                disabled={!newItemName.trim() || !(parseFloat(newItemRate) > 0)}
                aria-label="Add default item rate"
                className="col-span-2 min-h-[38px] px-2 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 rounded-lg inline-flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
            >
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
