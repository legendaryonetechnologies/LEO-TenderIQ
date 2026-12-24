import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, parseISO, differenceInCalendarDays, isValid } from 'date-fns';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(value: number, compact = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (compact) {
    const abs = Math.abs(safe);
    if (abs >= 1e7) return `₹${(safe / 1e7).toFixed(2)} Cr`;
    if (abs >= 1e5) return `₹${(safe / 1e5).toFixed(2)} L`;
    if (abs >= 1e3) return `₹${(safe / 1e3).toFixed(1)}K`;
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: safe % 1 === 0 ? 0 : 2,
  }).format(safe);
}

export function formatDisplayDate(
  dateStr: string | undefined | null,
  pattern: 'DD MMM YYYY' | 'DD/MM/YYYY' | 'YYYY-MM-DD' = 'DD MMM YYYY'
): string {
  if (!dateStr) return '—';
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return dateStr;
  if (pattern === 'DD/MM/YYYY') return format(parsed, 'dd/MM/yyyy');
  if (pattern === 'YYYY-MM-DD') return format(parsed, 'yyyy-MM-dd');
  return format(parsed, 'dd MMM yyyy');
}

export function formatDateTime(isoStr: string | undefined | null): string {
  if (!isoStr) return '—';
  const parsed = parseISO(isoStr);
  if (!isValid(parsed)) return isoStr;
  return format(parsed, 'dd MMM yyyy, hh:mm a');
}

export function daysUntil(dateStr: string | undefined | null): number | null {
  if (!dateStr) return null;
  const parsed = parseISO(dateStr);
  if (!isValid(parsed)) return null;
  return differenceInCalendarDays(parsed, new Date());
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function nextReferenceId(prefix: string, existingRefs: string[]): string {
  const year = new Date().getFullYear();
  const fullPrefix = `${prefix}-${year}-`;
  let maxNum = 0;
  for (const ref of existingRefs) {
    if (ref.startsWith(fullPrefix)) {
      const numPart = parseInt(ref.slice(fullPrefix.length), 10);
      if (!Number.isNaN(numPart) && numPart > maxNum) {
        maxNum = numPart;
      }
    }
  }
  return `${fullPrefix}${String(maxNum + 1).padStart(3, '0')}`;
}

export interface LineCalcResult {
  lineSubtotal: number;
  discountAmount: number;
  taxableAmount: number;
  taxAmount: number;
  lineTotal: number;
}

export function calculateBidLine(
  qty: number,
  unitCost: number,
  discountPercent = 0,
  taxPercent = 18
): LineCalcResult {
  const safeQty = Math.max(0, Number.isFinite(qty) ? qty : 0);
  const safeCost = Math.max(0, Number.isFinite(unitCost) ? unitCost : 0);
  const safeDisc = Math.min(100, Math.max(0, Number.isFinite(discountPercent) ? discountPercent : 0));
  const safeTax = Math.min(100, Math.max(0, Number.isFinite(taxPercent) ? taxPercent : 0));

  const lineSubtotal = roundCurrency(safeQty * safeCost);
  const discountAmount = roundCurrency((lineSubtotal * safeDisc) / 100);
  const taxableAmount = roundCurrency(lineSubtotal - discountAmount);
  const taxAmount = roundCurrency((taxableAmount * safeTax) / 100);
  const lineTotal = roundCurrency(taxableAmount + taxAmount);

  return { lineSubtotal, discountAmount, taxableAmount, taxAmount, lineTotal };
}

export function safeDownloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
