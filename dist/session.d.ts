/**
 * youtubei.js sessions with YouTube: signed in with a browser's cookies, or
 * anonymous (which reads chat, but can't write or moderate).
 *
 * @module
 */
import { Innertube } from 'youtubei.js';
import type { CookieProblem } from './identifiers.js';
/** What the library asks of a youtubei.js session: an `Innertube` is one. */
export interface Session {
    actions: {
        execute: (path: string, payload?: Record<string, unknown>) => Promise<any>;
    };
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
/** Cookies that won't sign a session in. */
export declare class CookieError extends Error {
    readonly problem: CookieProblem;
    /** For `not-ascii`, where the character is. */
    readonly offset: number | null;
    constructor(problem: CookieProblem, offset?: number | null);
}
/**
 * A session with YouTube, signed in when `cookies` are given (checked first:
 * see {@link checkCookies}).
 *
 * @throws {@link CookieError} when the cookies won't sign it in
 */
export declare const createSession: ({ cookies, language, fetch }?: SessionOptions) => Promise<Innertube>;
//# sourceMappingURL=session.d.ts.map