/**
 * YouTube's identifiers: video ids, channel ids and handles, and the cookie
 * string of a signed-in session, checked before they're used, so a mistake
 * is named where it's made instead of failing later as a bare HTTP 400 or a
 * message that never sends.
 *
 * @module
 */

/** A video id: 11 characters of A-Z, a-z, 0-9, `_` and `-`. */
export const VIDEO_ID_PATTERN = /^[\w-]{11}$/;

/** A channel id: "UC" followed by 22 characters. */
export const CHANNEL_ID_PATTERN = /^UC[\w-]{22}$/;

/** A handle: "@" and 3 to 30 letters, digits, `_`, `-` or `.`. */
export const HANDLE_PATTERN = /^@[\p{L}\p{N}_.-]{3,30}$/u;

/** The cookies that authenticate a session: without one, it stays anonymous. */
export const SESSION_COOKIE_NAMES: readonly string[] = Object.freeze([
  'SID',
  'HSID',
  'SSID',
  'APISID',
  'SAPISID',
  'LOGIN_INFO',
  '__Secure-1PSID',
  '__Secure-3PSID',
]);

/**
 * The cookie requests are signed with (an `Authorization: SAPISIDHASH`
 * header): without it, reading works and every message sent fails with 401.
 */
export const SIGNING_COOKIE_NAME = 'SAPISID';

// A Cookie header may only carry printable US-ASCII: anything else makes
// fetch reject the whole request, far away from the mistake.
const PRINTABLE_ASCII = /^[\x20-\x7E]*$/;

// Copying from DevTools' Headers pane (or document.cookie) cuts long values
// with an ellipsis: by far the most common way this goes wrong.
const TRUNCATION_MARKER = '…';

export const isVideoId = (value: unknown): value is string => {
  return typeof value === 'string' && VIDEO_ID_PATTERN.test(value);
};

export const isChannelId = (value: unknown): value is string => {
  return typeof value === 'string' && CHANNEL_ID_PATTERN.test(value);
};

export const isHandle = (value: unknown): value is string => {
  return typeof value === 'string' && HANDLE_PATTERN.test(value);
};

/** Why a channel reference can't be used, or null when it can. */
export type ChannelProblem = 'empty' | 'not-a-channel' | 'channel-id-length';

/**
 * Whether `channel` names a channel: a channel id ("UC…", exactly 24
 * characters) or a handle ("@…").
 */
export const checkChannel = (channel: string): ChannelProblem | null => {
  if (!channel) {
    return 'empty';
  }

  if (channel.startsWith('UC')) {
    return isChannelId(channel) ? null : 'channel-id-length';
  }

  return isHandle(channel) ? null : 'not-a-channel';
};

/** A channel's address on youtube.com, after the domain: `@handle` or `channel/UC…`. */
export const channelPath = (channel: string): string => {
  return channel.startsWith('@') ? channel : `channel/${channel}`;
};

/** Why a cookie string won't sign a session in. */
export type CookieProblem =
  /** Cut short with "…" where it was copied from: part of it is missing. */
  | 'truncated'
  /** A character no HTTP header may carry (see `offset`). */
  | 'not-ascii'
  /** No cookie that authenticates a session: it would stay anonymous. */
  | 'no-session'
  /** No SAPISID, which signs requests: sending would fail with 401. */
  | 'no-signing-cookie';

export type CookieCheck =
  | { ok: true; names: string[] }
  | { ok: false; problem: CookieProblem; offset?: number };

/** The names in a cookie string (`a=1; b=2` → `['a', 'b']`). */
export const cookieNames = (cookies: string): string[] => {
  return cookies
    .split(';')
    .map((pair) => pair.split('=')[0]?.trim() ?? '')
    .filter(Boolean);
};

/**
 * Whether a cookie string (a signed-in browser's, as "Copy as cURL" gives
 * it) will sign a session in, and why not.
 */
export const checkCookies = (cookies: string): CookieCheck => {
  if (cookies.includes(TRUNCATION_MARKER)) {
    return { ok: false, problem: 'truncated' };
  }

  if (!PRINTABLE_ASCII.test(cookies)) {
    const offset = [...cookies].findIndex((character) => !PRINTABLE_ASCII.test(character));
    return { ok: false, problem: 'not-ascii', offset };
  }

  const names = cookieNames(cookies);

  if (!SESSION_COOKIE_NAMES.some((name) => names.includes(name))) {
    return { ok: false, problem: 'no-session' };
  }

  if (!names.includes(SIGNING_COOKIE_NAME)) {
    return { ok: false, problem: 'no-signing-cookie' };
  }

  return { ok: true, names };
};
