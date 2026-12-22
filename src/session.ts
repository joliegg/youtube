/**
 * youtubei.js sessions with YouTube: signed in with a browser's cookies, or
 * anonymous (which reads chat, but can't write or moderate).
 *
 * @module
 */

import { Innertube } from 'youtubei.js';

import { checkCookies } from './identifiers.js';
import type { CookieProblem } from './identifiers.js';

/** What the library asks of a youtubei.js session: an `Innertube` is one. */
export interface Session {
  actions: { execute: (path: string, payload?: Record<string, unknown>) => Promise<any> };
  resolveURL: (url: string) => Promise<any>;
  getInfo: (videoId: string) => Promise<any>;
}

export interface SessionOptions {
  /**
   * A signed-in browser's cookies, as "Copy as cURL" gives them. The Headers
   * pane and `document.cookie` give an incomplete string (`document.cookie`
   * leaves out the cookies that sign the session in).
   */
  cookies?: string;

  /** YouTube's language for its own words (headlines, menus): youtubei.js's default when left out. */
  language?: string;

  fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

const COOKIE_PROBLEMS: Readonly<Record<CookieProblem, string>> = Object.freeze({
  'truncated': 'The cookies have a "…" in them: they were copied from a view that cuts long values, and part of them is missing.',
  'not-ascii': 'The cookies have a character no HTTP header may carry.',
  'no-session': 'The cookies have none of the ones that sign a session in (SID, SAPISID, __Secure-1PSID…), so YouTube would see an anonymous visitor.',
  'no-signing-cookie': 'The cookies have no SAPISID, which signs requests: chat would read, and every message sent would fail with 401.',
});

/** Cookies that won't sign a session in. */
export class CookieError extends Error {
  readonly problem: CookieProblem;

  /** For `not-ascii`, where the character is. */
  readonly offset: number | null;

  constructor(problem: CookieProblem, offset: number | null = null) {
    super(`${COOKIE_PROBLEMS[problem]}${offset === null ? '' : ` (at ${offset})`} Copy them from Chrome's DevTools: the Network tab, right-click a youtube.com request, Copy > Copy as cURL, and take the -b value.`);
    this.name = 'CookieError';
    this.problem = problem;
    this.offset = offset;
  }
}

/**
 * A session with YouTube, signed in when `cookies` are given (checked first:
 * see {@link checkCookies}).
 *
 * @throws {@link CookieError} when the cookies won't sign it in
 */
export const createSession = async ({ cookies, language, fetch }: SessionOptions = {}): Promise<Innertube> => {
  if (cookies) {
    const check = checkCookies(cookies);

    if (!check.ok) {
      throw new CookieError(check.problem, check.offset ?? null);
    }
  }

  // Not generate_session_locally: YouTube's browse and resolve_url refuse a
  // made-up session with a bare 400. retrieve_player: false skips the
  // player, which only deciphers video streams, saving a request.
  return Innertube.create({
    retrieve_player: false,
    ...(cookies ? { cookie: cookies } : {}),
    ...(language ? { lang: language } : {}),
    ...(fetch ? { fetch: fetch as never } : {}),
  });
};
