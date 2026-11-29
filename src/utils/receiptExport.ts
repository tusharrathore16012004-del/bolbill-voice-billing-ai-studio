import type {
  BillItem,
  BillSummary,
  DiscountMode,
  GstMode,
  PaymentMethod,
  ShopProfile,
} from "../types";
import { calculateItemSubtotal, formatINR, formatQty } from "./billing";

export interface ReceiptExportData {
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
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadReceiptText(data: ReceiptExportData): void {
  const width = 44;
  const line = "-".repeat(width);
  const doubleLine = "=".repeat(width);
  const center = (text: string) => {
    const trimmed = text.slice(0, width);
    const leftPad = Math.max(0, Math.floor((width - trimmed.length) / 2));
    return " ".repeat(leftPad) + trimmed;
  };
  const pair = (left: string, right: string) => {
    const maxLeft = Math.max(8, width - right.length - 1);
    const l = left.length > maxLeft ? left.slice(0, maxLeft - 1) + "…" : left;
    const spaces = Math.max(1, width - l.length - right.length);
    return l + " ".repeat(spaces) + right;
  };

  const rows: string[] = [
    center(data.shop.name.toUpperCase()),
  ];
  if (data.shop.tagline) rows.push(center(data.shop.tagline));
  if (data.shop.address) rows.push(center(data.shop.address));
  if (data.shop.phone) rows.push(center(`Tel: ${data.shop.phone}`));
  if (data.shop.gstin) rows.push(center(`GSTIN: ${data.shop.gstin}`));
  rows.push(doubleLine);
  rows.push(pair(`Bill #: ${data.billNumber}`, data.paymentMethod));
  rows.push(pair("Date:", data.timestamp));
  if (data.customerName.trim()) {
    rows.push(pair("Customer:", data.customerName.trim()));
  }
  rows.push(line);
  rows.push(pair("ITEM (QTY x RATE)", "AMOUNT"));
  rows.push(line);

  for (const item of data.items) {
    const subtotal = calculateItemSubtotal(item);
    rows.push(item.name);
    rows.push(
      pair(
        `  ${formatQty(item.quantity)} ${item.unit} x ${formatINR(item.unitPrice)}`,
        formatINR(subtotal)
      )
    );
  }

  rows.push(line);
  rows.push(pair("Items Subtotal", formatINR(data.summary.itemsSubtotal)));
  if (data.summary.discountAmount > 0) {
    const discLabel =
      data.discountMode === "percent" ? `Discount (${data.discountValue}%)` : "Discount";
    rows.push(pair(discLabel, `-${formatINR(data.summary.discountAmount)}`));
  }
  if (data.gstPercent > 0) {
    const half = Number((data.gstPercent / 2).toFixed(2));
    rows.push(
      pair(
        `CGST (${half}%)${data.gstMode === "inclusive" ? " incl." : ""}`,
        formatINR(data.summary.cgstAmount)
      )
    );
    rows.push(
      pair(
        `SGST (${half}%)${data.gstMode === "inclusive" ? " incl." : ""}`,
        formatINR(data.summary.sgstAmount)
      )
    );
  }
  rows.push(doubleLine);
  rows.push(pair("GRAND TOTAL", formatINR(data.summary.grandTotal)));
  rows.push(doubleLine);
  rows.push("");
  rows.push(center("Thank you! Please visit again."));
  rows.push(center("Generated with BolBill"));

  const blob = new Blob([rows.join("\n")], { type: "text/plain;charset=utf-8" });
  triggerBlobDownload(blob, `BolBill-${data.billNumber}.txt`);
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [text];
}

export function downloadReceiptPng(data: ReceiptExportData): void {
  const scale = 2;
  const width = 460;
  const padX = 28;
  const contentWidth = width - padX * 2;

  const measureCanvas = document.createElement("canvas");
  const mCtx = measureCanvas.getContext("2d");
  if (!mCtx) return;

  mCtx.font = '600 14px "DM Sans", "Noto Sans Devanagari", sans-serif';
  const wrappedItemNames = data.items.map((item) =>
    wrapCanvasText(mCtx, item.name, contentWidth - 110)
  );

  const headerLines =
    (data.shop.tagline ? 1 : 0) +
    (data.shop.address ? 1 : 0) +
    (data.shop.phone ? 1 : 0) +
    (data.shop.gstin ? 1 : 0);

  const itemsHeight = wrappedItemNames.reduce((acc, lines) => acc + lines.length * 18 + 24, 0);
  const metaRows = 2 + (data.customerName.trim() ? 1 : 0);
  const summaryRows =
    1 + (data.summary.discountAmount > 0 ? 1 : 0) + (data.gstPercent > 0 ? 2 : 0);

  const height =
    120 +
    headerLines * 18 +
    metaRows * 20 +
    Math.max(40, itemsHeight) +
    summaryRows * 22 +
    130;

  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.scale(scale, scale);

  // Paper background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // Top subtle accent rule
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, width, 6);

  let y = 36;

  // Shop name
  ctx.fillStyle = "#0f172a";
  ctx.textAlign = "center";
  ctx.font = '700 20px "Plus Jakarta Sans", "Noto Sans Devanagari", sans-serif';
  ctx.fillText(data.shop.name, width / 2, y);
  y += 22;

  ctx.fillStyle = "#475569";
  ctx.font = '400 12px "DM Sans", "Noto Sans Devanagari", sans-serif';
  if (data.shop.tagline) {
    ctx.fillText(data.shop.tagline, width / 2, y);
    y += 18;
  }
  if (data.shop.address) {
    ctx.fillText(data.shop.address, width / 2, y);
    y += 18;
  }
  if (data.shop.phone) {
    ctx.fillText(`Tel: ${data.shop.phone}`, width / 2, y);
    y += 18;
  }
  if (data.shop.gstin) {
    ctx.font = '500 11px "JetBrains Mono", monospace';
    ctx.fillText(`GSTIN: ${data.shop.gstin}`, width / 2, y);
    y += 18;
  }

  const drawDashed = (yPos: number) => {
    ctx.save();
    ctx.strokeStyle = "#cbd5e1";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padX, yPos);
    ctx.lineTo(width - padX, yPos);
    ctx.stroke();
    ctx.restore();
  };

  y += 6;
  drawDashed(y);
  y += 20;

  // Bill metadata
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.fillStyle = "#334155";
  ctx.textAlign = "left";
  ctx.fillText(`BILL #${data.billNumber}`, padX, y);
  ctx.textAlign = "right";
  ctx.fillText(data.paymentMethod.toUpperCase(), width - padX, y);
  y += 20;

  ctx.textAlign = "left";
  ctx.fillStyle = "#64748b";
  ctx.font = '400 12px "DM Sans", sans-serif';
  ctx.fillText(data.timestamp, padX, y);
  y += 20;

  if (data.customerName.trim()) {
    ctx.fillStyle = "#334155";
    ctx.fillText(`Customer: ${data.customerName.trim()}`, padX, y);
    y += 20;
  }

  drawDashed(y);
  y += 20;

  // Table header
  ctx.fillStyle = "#64748b";
  ctx.font = '600 11px "DM Sans", sans-serif';
  ctx.textAlign = "left";
  ctx.fillText("ITEM", padX, y);
  ctx.textAlign = "right";
  ctx.fillText("AMOUNT", width - padX, y);
  y += 10;
  drawDashed(y);
  y += 20;

  // Line items
  data.items.forEach((item, idx) => {
    const nameLines = wrappedItemNames[idx] || [item.name];
    const subtotal = calculateItemSubtotal(item);

    ctx.fillStyle = "#0f172a";
    ctx.font = '600 13px "DM Sans", "Noto Sans Devanagari", sans-serif';
    nameLines.forEach((lineText, lineIdx) => {
      ctx.textAlign = "left";
      ctx.fillText(lineText, padX, y + lineIdx * 18);
    });

    ctx.textAlign = "right";
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(formatINR(subtotal), width - padX, y);

    y += nameLines.length * 18;
    ctx.textAlign = "left";
    ctx.fillStyle = "#64748b";
    ctx.font = '400 11px "JetBrains Mono", monospace';
    ctx.fillText(
      `${formatQty(item.quantity)} ${item.unit} × ${formatINR(item.unitPrice)}`,
      padX,
      y
    );
    y += 22;
  });

  drawDashed(y);
  y += 22;

  const drawSummaryRow = (label: string, val: string, bold = false, color = "#334155") => {
    ctx.fillStyle = color;
    ctx.textAlign = "left";
    ctx.font = bold
      ? '700 16px "Plus Jakarta Sans", sans-serif'
      : '400 13px "DM Sans", sans-serif';
    ctx.fillText(label, padX, y);

    ctx.textAlign = "right";
    ctx.font = bold
      ? '700 18px "JetBrains Mono", monospace'
      : '500 13px "JetBrains Mono", monospace';
    ctx.fillText(val, width - padX, y);
    y += bold ? 28 : 22;
  };

  drawSummaryRow("Items Subtotal", formatINR(data.summary.itemsSubtotal));
  if (data.summary.discountAmount > 0) {
    const label =
      data.discountMode === "percent" ? `Discount (${data.discountValue}%)` : "Discount";
    drawSummaryRow(label, `-${formatINR(data.summary.discountAmount)}`, false, "#059669");
  }
  if (data.gstPercent > 0) {
    const half = Number((data.gstPercent / 2).toFixed(2));
    const suffix = data.gstMode === "inclusive" ? " (incl.)" : "";
    drawSummaryRow(`CGST ${half}%${suffix}`, formatINR(data.summary.cgstAmount));
    drawSummaryRow(`SGST ${half}%${suffix}`, formatINR(data.summary.sgstAmount));
  }

  y += 2;
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(width - padX, y);
  ctx.stroke();
  y += 24;

  drawSummaryRow("Grand Total", formatINR(data.summary.grandTotal), true, "#0f172a");

  y += 8;
  ctx.textAlign = "center";
  ctx.fillStyle = "#64748b";
  ctx.font = '500 12px "DM Sans", sans-serif';
  ctx.fillText("Thank you for shopping with us!", width / 2, y);
  y += 18;
  ctx.font = '400 10px "DM Sans", sans-serif';
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("Billed via BolBill", width / 2, y);

  canvas.toBlob((blob) => {
    if (blob) {
      triggerBlobDownload(blob, `BolBill-${data.billNumber}.png`);
    }
  }, "image/png");
}
