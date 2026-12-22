/**
 * YouTube's identifiers: video ids, channel ids and handles, and the cookie
 * string of a signed-in session, checked before they're used, so a mistake
 * is named where it's made instead of failing later as a bare HTTP 400 or a
 * message that never sends.
 *
 * @module
 */
/** A video id: 11 characters of A-Z, a-z, 0-9, `_` and `-`. */
export declare const VIDEO_ID_PATTERN: RegExp;
/** A channel id: "UC" followed by 22 characters. */
export declare const CHANNEL_ID_PATTERN: RegExp;
/** A handle: "@" and 3 to 30 letters, digits, `_`, `-` or `.`. */
export declare const HANDLE_PATTERN: RegExp;
/** The cookies that authenticate a session: without one, it stays anonymous. */
export declare const SESSION_COOKIE_NAMES: readonly string[];
/**
 * The cookie requests are signed with (an `Authorization: SAPISIDHASH`
 * header): without it, reading works and every message sent fails with 401.
 */
export declare const SIGNING_COOKIE_NAME = "SAPISID";
export declare const isVideoId: (value: unknown) => value is string;
export declare const isChannelId: (value: unknown) => value is string;
export declare const isHandle: (value: unknown) => value is string;
/** Why a channel reference can't be used, or null when it can. */
export type ChannelProblem = 'empty' | 'not-a-channel' | 'channel-id-length';
/**
 * Whether `channel` names a channel: a channel id ("UC…", exactly 24
 * characters) or a handle ("@…").
 */
export declare const checkChannel: (channel: string) => ChannelProblem | null;
/** A channel's address on youtube.com, after the domain: `@handle` or `channel/UC…`. */
export declare const channelPath: (channel: string) => string;
/** Why a cookie string won't sign a session in. */
export type CookieProblem = 
/** Cut short with "…" where it was copied from: part of it is missing. */
'truncated'
/** A character no HTTP header may carry (see `offset`). */
 | 'not-ascii'
/** No cookie that authenticates a session: it would stay anonymous. */
 | 'no-session'
/** No SAPISID, which signs requests: sending would fail with 401. */
 | 'no-signing-cookie';
export type CookieCheck = {
    ok: true;
    names: string[];
} | {
    ok: false;
    problem: CookieProblem;
    offset?: number;
};
/** The names in a cookie string (`a=1; b=2` → `['a', 'b']`). */
export declare const cookieNames: (cookies: string) => string[];
/**
 * Whether a cookie string (a signed-in browser's, as "Copy as cURL" gives
 * it) will sign a session in, and why not.
 */
export declare const checkCookies: (cookies: string) => CookieCheck;
//# sourceMappingURL=identifiers.d.ts.map