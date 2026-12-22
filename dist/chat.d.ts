/**
 * Reading live chat: what each of youtubei.js's chat actions says, in the
 * library's own shapes. Pure functions, with no requests.
 *
 * @module
 */
import type { TextNode } from './text.js';
import type { ChatAuthor, ChatBadgeName, ChatEmote, ChatEvent, ChatMessage, PaidItem, PaidKind, PinnedMessage } from './types.js';
/** A badge's icon, and what it means. */
export declare const BADGE_ICON_TYPES: Readonly<Record<string, ChatBadgeName>>;
/** The chat items that are money or a membership changing hands, by youtubei.js's type. */
export declare const PAID_ITEM_TYPES: Readonly<Record<string, PaidKind>>;
export interface ReadOptions {
    /**
     * Whether the signed-in account wrote it, by its author's channel id and
     * text (see {@link LiveChat}, which knows what it sent).
     */
    isSelf?: (channelId: string, text: string) => boolean;
}
/** A name without the "@" of a handle ("@streamer" → "streamer"). */
export declare const authorName: (name: unknown) => string;
/**
 * What a badge is: by its icon, or a member's, which has none (it's the
 * channel's own image); null for one this doesn't know.
 */
export declare const badgeNameOf: (badge: any) => ChatBadgeName | null;
/** Someone in chat, from youtubei.js's Author (or anything shaped like it). */
export declare const readAuthor: (author: any) => ChatAuthor;
/**
 * The emotes in a Text, by their place in the words {@link textToString}
 * reads from it, so each one's `name` is `text.substring(start, end + 1)`.
 */
export declare const readEmotes: (message: TextNode | null | undefined) => ChatEmote[];
/** A chat message, from youtubei.js's LiveChatTextMessage. */
export declare const readChatMessage: (item: any, { isSelf }?: ReadOptions) => ChatMessage;
/**
 * Money or a membership changing hands, from one of youtubei.js's paid chat
 * items (see {@link PAID_ITEM_TYPES}); null for anything else.
 */
export declare const readPaidItem: (item: any, { isSelf }?: ReadOptions) => PaidItem | null;
/** What's pinned, from a banner's message; null when it isn't a message. */
export declare const readPinnedMessage: (message: any) => PinnedMessage | null;
/**
 * What one of youtubei.js's chat actions says; null for what this doesn't
 * read (tickers, which repeat every Super Chat for the bar above chat;
 * polls; YouTube's own notices…).
 */
export declare const readChatAction: (action: any, options?: ReadOptions) => ChatEvent | null;
//# sourceMappingURL=chat.d.ts.map