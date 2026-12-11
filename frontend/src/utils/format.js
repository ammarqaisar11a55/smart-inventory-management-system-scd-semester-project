/*
 * utils/format.js - Number, money and date formatting in one place,
 * so every page shows PKR and dates the same way.
 */
const pkr = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 });
const pkrExact = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', minimumFractionDigits: 2 });
const number = new Intl.NumberFormat('en-PK');
const compact = new Intl.NumberFormat('en-PK', { notation: 'compact', maximumFractionDigits: 1 });

export const formatPKR = (value) => pkr.format(Number(value || 0));
export const formatPKRExact = (value) => pkrExact.format(Number(value || 0));
export const formatNumber = (value) => number.format(Number(value || 0));
export const formatCompact = (value) => compact.format(Number(value || 0));

export function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatMonth(yyyyMm) {
  const [year, month] = yyyyMm.split('-').map(Number);
  return new Date(year, month - 1, 1).toLocaleString('en-PK', { month: 'long', year: 'numeric' });
}

/** 'YYYY-MM' of the last finished month (default for the monthly report). */
export function lastCompleteMonth() {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Stock status as text + tone, so it is never shown by colour alone. */
export function stockStatus(product) {
  if (product.quantity === 0) return { label: 'Out of stock', tone: 'error' };
  if (product.quantity <= product.reorder_level) return { label: 'Low stock', tone: 'warning' };
  return { label: 'In stock', tone: 'success' };
}
