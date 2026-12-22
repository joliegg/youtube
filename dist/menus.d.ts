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
import type { ModerationKind } from './types.js';
/** The icons of a message menu's moderation options, most likely first. */
export declare const MODERATION_ICONS: Readonly<Record<ModerationKind, readonly string[]>>;
/** Pinning, from a message's menu, and unpinning, from the pinned banner's ("keep", in Material's words). */
export declare const PIN_ICONS: readonly string[];
export declare const UNPIN_ICONS: readonly string[];
/** Their words, for a menu whose icons say neither. */
export declare const PIN_WORDS: RegExp;
export declare const UNPIN_WORDS: RegExp;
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
export declare const secondsIn: (words: unknown) => number | null;
/** Every moderation call in some of YouTube's data. */
export declare const findModerationCalls: (raw: unknown) => ModerationCall[];
/**
 * The call for the length closest to `seconds` (five minutes without one);
 * when none says a length, the last, which is the dialog's own confirm.
 */
export declare const chooseCall: (calls: readonly ModerationCall[], seconds: number | null) => ModerationCall | null;
/**
 * The call for the shortest length offered (YouTube's ten seconds); null
 * when none says a length, so shortening never becomes some other timeout.
 */
export declare const shortestCall: (calls: readonly ModerationCall[]) => ModerationCall | null;
/** The option in a menu's raw data whose icon is one of `icons`. */
export declare const findMenuOption: (raw: unknown, icons: readonly string[]) => unknown;
/** An outline of some of YouTube's data: its keys and words, without params, tokens or anything long. */
export declare const outline: (raw: unknown) => string;
/** The icons a menu's options have. */
export declare const menuIcons: (entries: readonly MenuEntry[]) => string[];
/**
 * The icon of a menu's option: the first of `icons` it has, or else an
 * option whose words match `words` (and not `avoid`).
 */
export declare const findOption: (entries: readonly MenuEntry[], { icons, words, avoid }: {
    icons: readonly string[];
    words?: RegExp | null;
    avoid?: RegExp | null;
}) => string | null;
/** Whether an option opens something (a dialog) instead of calling YouTube. */
export declare const opensDialog: (entry: MenuEntry | undefined) => boolean;
//# sourceMappingURL=menus.d.ts.map