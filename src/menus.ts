/**
 * YouTube's chat menus and moderation dialogs.
 *
 * Moderating a message, or pinning it, is what the streamer would click in
 * its menu. The menu is YouTube's own, unversioned and in the account's
 * language, so its options are found by their icons, then by their words.
 * Some options now open a dialog instead of acting (a timeout asks for how
 * long), which youtubei.js can't "click": the moderation calls inside are
 * found in YouTube's data, each with its path, its params and the words next
 * to it ("5 minutos"), to pick the length closest to the one asked for.
 *
 * What isn't found is described with an outline of what was there (its keys
 * and words, never its params), so the next change can be read from a log.
 *
 * @module
 */

import { textOf } from './text.js';
import type { ModerationKind } from './types.js';

/** The icons of a message menu's moderation options, most likely first. */
export const MODERATION_ICONS: Readonly<Record<ModerationKind, readonly string[]>> = Object.freeze({
  delete: ['DELETE'],
  timeout: ['HOURGLASS'],
  ban: ['REMOVE_CIRCLE', 'BLOCK', 'NOT_INTERESTED'],
});

/** Pinning, from a message's menu, and unpinning, from the pinned banner's ("keep", in Material's words). */
export const PIN_ICONS: readonly string[] = Object.freeze(['KEEP', 'PUSH_PIN', 'PIN']);
export const UNPIN_ICONS: readonly string[] = Object.freeze(['KEEP_OFF', 'PUSH_PIN_OFF', 'UNPIN']);

/** Their words, for a menu whose icons say neither. */
export const PIN_WORDS = /\b(pin|fijar|anclar)\b/i;
export const UNPIN_WORDS = /(unpin|desfijar|dejar de fijar|no fijar)/i;

// A number of seconds, minutes, hours or days in an option's words.
const UNITS: ReadonlyArray<[RegExp, number]> = [
  [/(\d+(?:[.,]\d+)?)\s*(?:segundos?|seconds?|secs?|s)\b/i, 1],
  [/(\d+(?:[.,]\d+)?)\s*(?:minutos?|minutes?|mins?)\b/i, 60],
  [/(\d+(?:[.,]\d+)?)\s*(?:horas?|hours?|hrs?|h)\b/i, 3_600],
  [/(\d+(?:[.,]\d+)?)\s*(?:d[ií]as?|days?)\b/i, 86_400],
];

// Where YouTube puts a button's or an option's words.
const LABEL_KEYS = ['title', 'text', 'label', 'buttonText', 'displayText', 'optionText', 'accessibilityText'];
const MODERATION_KEY = /^(moderate[A-Za-z]*|liveChatAction)Endpoint$/;

// What an outline leaves out: what a call carries, and noise.
const OUTLINE_SKIPPED_KEYS = new Set(['params', 'trackingParams', 'clickTrackingParams', 'loggingDirectives', 'accessibility']);
const OUTLINE_LIMIT = 2_000;
const OUTLINE_DEPTH = 16;

// A timeout without a length asked for: YouTube's usual five minutes.
const DEFAULT_TIMEOUT_SECONDS = 300;

/** A moderation call found in YouTube's data. */
export interface ModerationCall {
  /** Its path, as youtubei.js takes it ("/live_chat/moderate"). */
  path: string;

  params: string;

  /** The nearest words: the option's label. */
  label: string | null;

  /** The length its words say, for a timeout. */
  seconds: number | null;
}

/** A menu option, as youtubei.js parsed it (a MenuServiceItem). */
export interface MenuEntry {
  icon_type?: string;
  text?: unknown;
  endpoint?: any;
}

/** How many seconds some words say ("5 minutos", "24 hours"); null when they say none. */
export const secondsIn = (words: unknown): number | null => {
  for (const [pattern, unit] of UNITS) {
    const match = String(words ?? '').match(pattern);

    if (match?.[1]) {
      return Math.round(Number(match[1].replace(',', '.')) * unit);
    }
  }

  return null;
};

// A path as youtubei.js takes it: "/live_chat/moderate".
const pathOf = (apiUrl: unknown): string => {
  return `/${String(apiUrl ?? 'live_chat/moderate').replace(/^\/?(youtubei\/v1\/)?/, '')}`;
};

/** Every moderation call in some of YouTube's data. */
export const findModerationCalls = (raw: unknown): ModerationCall[] => {
  const calls: ModerationCall[] = [];
  const seen = new WeakSet<object>();

  const walk = (value: unknown, label: string | null): void => {
    if (!value || typeof value !== 'object' || seen.has(value)) {
      return;
    }

    seen.add(value);

    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, label);
      }

      return;
    }

    const record = value as Record<string, any>;
    const own = LABEL_KEYS.map((key) => textOf(record[key])).find(Boolean) || null;
    const here = own ?? label;

    for (const [key, inner] of Object.entries(record)) {
      if (MODERATION_KEY.test(key) && typeof inner?.params === 'string') {
        calls.push({ path: pathOf(record.commandMetadata?.webCommandMetadata?.apiUrl), params: inner.params, label: here, seconds: secondsIn(here) });
      } else if (key !== 'commandMetadata') {
        walk(inner, here);
      }
    }
  };

  walk(raw, null);
  return calls;
};

/**
 * The call for the length closest to `seconds` (five minutes without one);
 * when none says a length, the last, which is the dialog's own confirm.
 */
export const chooseCall = (calls: readonly ModerationCall[], seconds: number | null): ModerationCall | null => {
  const timed = calls.filter((call): call is ModerationCall & { seconds: number } => call.seconds !== null);

  if (timed.length > 0) {
    const wanted = seconds !== null && Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_TIMEOUT_SECONDS;
    return timed.reduce((best, call) => (Math.abs(call.seconds - wanted) < Math.abs(best.seconds - wanted) ? call : best));
  }

  return calls.at(-1) ?? null;
};

/**
 * The call for the shortest length offered (YouTube's ten seconds); null
 * when none says a length, so shortening never becomes some other timeout.
 */
export const shortestCall = (calls: readonly ModerationCall[]): ModerationCall | null => {
  return calls
    .filter((call) => call.seconds !== null)
    .reduce<ModerationCall | null>((best, call) => (best === null || (call.seconds as number) < (best.seconds as number) ? call : best), null);
};

/** The option in a menu's raw data whose icon is one of `icons`. */
export const findMenuOption = (raw: unknown, icons: readonly string[]): unknown => {
  const seen = new WeakSet<object>();

  const walk = (value: unknown): unknown => {
    if (!value || typeof value !== 'object' || seen.has(value)) {
      return null;
    }

    seen.add(value);

    if (!Array.isArray(value) && icons.includes((value as any).icon?.iconType)) {
      return value;
    }

    for (const inner of Object.values(value)) {
      const found = walk(inner);

      if (found) {
        return found;
      }
    }

    return null;
  };

  return walk(raw);
};

/** An outline of some of YouTube's data: its keys and words, without params, tokens or anything long. */
export const outline = (raw: unknown): string => {
  const seen = new WeakSet<object>();

  const shape = (value: unknown, depth: number): unknown => {
    if (typeof value === 'string') {
      return value.length > 40 ? '…' : value;
    }

    if (!value || typeof value !== 'object') {
      return value;
    }

    if (seen.has(value) || depth > OUTLINE_DEPTH) {
      return '…';
    }

    seen.add(value);

    if (Array.isArray(value)) {
      return value.slice(0, 8).map((item) => shape(item, depth + 1));
    }

    const record = value as Record<string, unknown>;
    const words = textOf(record);

    if (words && (record.simpleText !== undefined || record.runs !== undefined)) {
      return words.slice(0, 60);
    }

    return Object.fromEntries(Object.entries(record)
      .filter(([key]) => !OUTLINE_SKIPPED_KEYS.has(key))
      .map(([key, inner]) => [key, shape(inner, depth + 1)]));
  };

  const text = JSON.stringify(shape(raw, 0)) ?? '';
  return text.length > OUTLINE_LIMIT ? `${text.slice(0, OUTLINE_LIMIT)}…` : text;
};

/** The icons a menu's options have. */
export const menuIcons = (entries: readonly MenuEntry[]): string[] => {
  return entries.map((entry) => entry.icon_type).filter((icon): icon is string => typeof icon === 'string');
};

/**
 * The icon of a menu's option: the first of `icons` it has, or else an
 * option whose words match `words` (and not `avoid`).
 */
export const findOption = (entries: readonly MenuEntry[], { icons, words = null, avoid = null }: {
  icons: readonly string[];
  words?: RegExp | null;
  avoid?: RegExp | null;
}): string | null => {
  const offered = menuIcons(entries);
  const byIcon = icons.find((candidate) => offered.includes(candidate));

  if (byIcon) {
    return byIcon;
  }

  if (!words) {
    return null;
  }

  const byWords = entries.find((entry) => {
    const text = textOf(entry.text) || String(entry.text ?? '');
    return typeof entry.icon_type === 'string' && words.test(text) && !(avoid && avoid.test(text));
  });

  return byWords?.icon_type ?? null;
};

/** Whether an option opens something (a dialog) instead of calling YouTube. */
export const opensDialog = (entry: MenuEntry | undefined): boolean => {
  let command = entry?.endpoint?.command;

  if (Array.isArray(command?.commands)) {
    command = command.commands.at(-1);
  }

  return Boolean(command) && typeof command.getApiPath !== 'function';
};
