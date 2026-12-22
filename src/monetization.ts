/**
 * Reading what paid chat items say in words: their amounts and currencies,
 * Super Chat tiers by colour, a milestone's months, how many memberships a
 * gift gave, and which Gift a Gift is.
 *
 * @module
 */

import { withScheme } from './images.js';
import type { SuperChatTier } from './types.js';

// YouTube says no ISO code: it's read from the amount's symbol or code. These
// add to what Intl knows (longest first once merged).
const CURRENCY_ALIASES: ReadonlyArray<[string, string]> = [
  ['MX$', 'MXN'],
  ['CA$', 'CAD'],
  ['NZ$', 'NZD'],
  ['HK$', 'HKD'],
  ['NT$', 'TWD'],
  ['R$', 'BRL'],
  ['A$', 'AUD'],
  ['US$', 'USD'],
  ['₹', 'INR'],
  ['£', 'GBP'],
  ['€', 'EUR'],
  ['¥', 'JPY'],
  ['₩', 'KRW'],
  ['₱', 'PHP'],
  ['₪', 'ILS'],
  ['₫', 'VND'],
  ['฿', 'THB'],
  ['₦', 'NGN'],
  ['zł', 'PLN'],
  ['Rp', 'IDR'],
  ['RM', 'MYR'],
  ['S$', 'SGD'],
  ['CHF', 'CHF'],
  ['SEK', 'SEK'],
  ['$', 'USD'],
];

// YouTube's fixed Super Chat colours (RGB), cheapest to most expensive.
const SUPER_CHAT_TIERS: Readonly<Record<string, SuperChatTier>> = Object.freeze({
  '1e88e5': 'blue',
  '00e5ff': 'cyan',
  '1de9b6': 'teal',
  'ffca28': 'yellow',
  'f57c00': 'orange',
  'e91e63': 'magenta',
  'e62117': 'red',
});

// The longest a Gift's name is kept.
const GIFT_NAME_MAXIMUM_LENGTH = 60;

const CURRENCY_CODE = /\b([A-Z]{3})\b\s*\$?\s*(?=[\d.,])/;

let supportedCurrencies: Set<string> | null = null;
let currencyLabels: Array<[string, string]> | null = null;

const currencies = (): Set<string> => {
  supportedCurrencies ??= new Set(Intl.supportedValuesOf('currency').filter((currency) => currency !== 'XTS' && currency !== 'XXX'));
  return supportedCurrencies;
};

// Every symbol a currency is written with, longest first.
const labels = (): Array<[string, string]> => {
  if (currencyLabels) {
    return currencyLabels;
  }

  const found = new Map<string, string>(CURRENCY_ALIASES);

  for (const currency of currencies()) {
    const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency, currencyDisplay: 'symbol' });
    const label = formatter.formatToParts(1).find((part) => part.type === 'currency')?.value.replace(/\s+/g, ' ');

    if (!label || label === currency || label === '¤' || found.has(label)) {
      continue;
    }

    found.set(label, currency);
  }

  currencyLabels = [...found.entries()].sort(([first], [second]) => second.length - first.length);
  return currencyLabels;
};

const fractionDigits = (currency: string | null): number => {
  if (!currency || !currencies().has(currency)) {
    return 2;
  }

  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
};

/**
 * The number and ISO currency in YouTube's amount ("MX$100.00", "¥500",
 * "€4,99"). Both "." and "," are decimal separators somewhere and thousands
 * separators elsewhere: the last one is decimal when what follows it has as
 * many digits as the currency's cents (or two, for an unknown currency).
 */
export const parsePurchaseAmount = (formatted: unknown): { amount: number | null; currency: string | null } => {
  if (typeof formatted !== 'string' || !formatted.trim()) {
    return { amount: null, currency: null };
  }

  const text = formatted.trim().replace(/\s+/g, ' ');
  const code = CURRENCY_CODE.exec(text)?.[1];
  let currency = code && currencies().has(code) ? code : null;

  if (!currency) {
    currency = labels().find(([label]) => text.includes(label))?.[1] ?? null;
  }

  const digits = text.replace(/[^\d.,]/g, '');

  if (!digits) {
    return { amount: null, currency };
  }

  const lastSeparator = Math.max(digits.lastIndexOf('.'), digits.lastIndexOf(','));
  let normalized = digits.replace(/[.,]/g, '');

  if (lastSeparator !== -1 && digits.length - lastSeparator - 1 === fractionDigits(currency)) {
    normalized = `${digits.slice(0, lastSeparator).replace(/[.,]/g, '')}.${digits.slice(lastSeparator + 1)}`;
  }

  const amount = Number.parseFloat(normalized);
  return { amount: Number.isFinite(amount) ? amount : null, currency };
};

/**
 * A Super Chat's tier, from the colour YouTube gives it (an ARGB number: a
 * Super Chat's header, a Super Sticker's amount). Null for another colour.
 */
export const superChatTier = (color: unknown): SuperChatTier | null => {
  if (typeof color !== 'number') {
    return null;
  }

  const rgb = (color & 0x00ffffff).toString(16).padStart(6, '0');
  return SUPER_CHAT_TIERS[rgb] ?? null;
};

/** The months in a milestone ("Member for 6 months"); null for words that name none. */
export const memberMonthsOf = (text: unknown): number | null => {
  const match = /(\d+)\s*months?\b/i.exec(typeof text === 'string' ? text : '');
  const months = match ? Number(match[1]) : null;
  return months !== null && Number.isSafeInteger(months) && months > 0 ? months : null;
};

/**
 * How many memberships a gift purchase gave ("Sent 5 Stars gift
 * memberships", "Regaló 10 membresías"): the first number in its words, 1
 * when they name none.
 */
export const giftCountOf = (text: unknown): number => {
  const match = /\d+/.exec(typeof text === 'string' ? text.replace(/[.,](?=\d{3}\b)/g, '') : '');
  const count = match ? Number(match[0]) : 1;
  return Number.isSafeInteger(count) && count > 0 ? count : 1;
};

/**
 * Which Gift a Gift is: from its image's description ("@Ana sent a gift,
 * Party hat"), or else its line ("sent Party hat"). Null when neither says.
 */
export const giftNameOf = (item: any): string | null => {
  const label = typeof item?.gift_image_a11y_label === 'string' ? item.gift_image_a11y_label : '';
  const fromLabel = /sent a gift,\s*(.+)$/i.exec(label)?.[1]?.trim();

  if (fromLabel) {
    return fromLabel.slice(0, GIFT_NAME_MAXIMUM_LENGTH);
  }

  const line = typeof item?.text?.content === 'string' ? item.text.content.trim() : '';
  const fromLine = line.replace(/^sent\s+/i, '').trim();
  return fromLine ? fromLine.slice(0, GIFT_NAME_MAXIMUM_LENGTH) : null;
};

/** A Gift's artwork: its largest image. */
export const giftImageOf = (item: any): string | null => {
  const sources = Array.isArray(item?.gift_image?.sources) ? item.gift_image.sources : [];

  const largest = sources
    .filter((source: any) => typeof source?.url === 'string' && source.url)
    .sort((first: any, second: any) => (second.width ?? 0) - (first.width ?? 0))[0];

  return largest ? withScheme(largest.url) : null;
};
