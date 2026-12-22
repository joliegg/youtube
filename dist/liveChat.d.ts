import { Emitter } from './emitter.js';
import type { Session } from './session.js';
import type { ChatItem, ChatMessage, ChatResult, ModerationKind, PaidItem, PinnedMessage, Video } from './types.js';
/** How often chat is asked for by default: within half a second of the fastest YouTube allows, at a modest rate. */
export declare const POLL_INTERVAL_MILLISECONDS = 2000;
/** The fastest and slowest chat is asked for. */
export declare const POLL_INTERVAL_MINIMUM_MILLISECONDS = 250;
export declare const POLL_INTERVAL_MAXIMUM_MILLISECONDS = 10000;
/** How often a channel that isn't live, or a waiting room, is looked at again. */
export declare const RECHECK_MILLISECONDS = 30000;
/** Waits before connecting again after errors, longer with each in a row (then the last, again and again). */
export declare const RETRY_DELAYS: readonly number[];
/** How many failed polls in a row start a new connection: a few fail and heal on their own. */
export declare const ERROR_THRESHOLD = 3;
/** Which of YouTube's chat views is read: "Top chat" or every message. */
export type ChatView = 'top' | 'all';
export interface LiveChatOptions {
    /** The session that writes, moderates, and reads what only members may: the signed-in one. */
    session: Session;
    /** Whether `session` is signed in: without it, nothing can be sent or moderated. */
    signedIn?: boolean;
    /**
     * The session public chats are read with: an anonymous one keeps the
     * reads (one every couple of seconds, all stream long) off the account.
     * `session` by default; a members-only chat is always read with `session`.
     */
    readingSession?: Session;
    /** Follow what this channel broadcasts (a channel id or a handle), stream after stream. */
    channel?: string;
    /** Or read one video's chat; it ends when the stream does. */
    videoId?: string;
    /**
     * Which of YouTube's views to read: `all` ("Live chat", the default),
     * every message; or `top` ("Top chat", YouTube's own default), which
     * leaves out what it takes for spam.
     */
    view?: ChatView;
    /** How often to ask for chat (see {@link POLL_INTERVAL_MILLISECONDS}). */
    pollIntervalMilliseconds?: number;
    /** How often a channel that isn't live, or a waiting room, is looked at again. */
    recheckMilliseconds?: number;
    retryDelays?: readonly number[];
    /** How many failed polls in a row start a new connection. */
    errorThreshold?: number;
    now?: () => number;
    /** What it waits with: the standard timers by default (a test's own, to move time along). */
    timers?: Timers;
}
/** Timers, like the standard ones. */
export interface Timers {
    setTimeout: (callback: () => void, milliseconds: number) => unknown;
    clearTimeout: (timer: unknown) => void;
}
export interface LiveDetails {
    /** It was already broadcasting when the chat was joined. */
    alreadyLive: boolean;
    /**
     * When it started broadcasting, by YouTube's clock, when that's known to
     * be since it was last seen waiting (and not ahead of this clock); null
     * when it isn't known that well, or it was already live.
     */
    startedAt: number | null;
}
export type LiveChatEvents = {
    /** The chat was joined: `earlier` is what it already had. */
    connected: [details: {
        video: Video;
        earlier: ChatItem[];
    }];
    /** A video began broadcasting (or was, when its chat was joined): once per video. */
    live: [video: Video, details: LiveDetails];
    /** Its chat was joined before it began broadcasting (a waiting room, a premiere): `live` comes when it does. */
    waiting: [video: Video];
    /** The channel isn't broadcasting: it's looked at again in `retryIn` milliseconds. */
    offline: [details: {
        retryIn: number;
    }];
    message: [message: ChatMessage];
    paid: [item: PaidItem];
    /** A message was deleted. */
    deleted: [messageId: string];
    /** Everything someone wrote was removed: a timeout or a ban (YouTube doesn't say which). */
    authorRemoved: [channelId: string];
    /** What's pinned, whoever pinned it; null once it isn't. */
    pinned: [pin: PinnedMessage | null];
    /** Whether the account may pin (only a channel's owner may), once a message's menu says, and when it changes. */
    pinning: [allowed: boolean];
    /** The stream ended (not a lost connection). */
    ended: [video: Video];
    /** The connection was lost, or is being replaced: it connects again in `retryIn` milliseconds. */
    reconnecting: [details: {
        reason: string;
        retryIn: number;
    }];
    /** Every chat action, as youtubei.js parsed it, for what the other events leave out. */
    action: [action: unknown];
    /** YouTube's menus or dialogs weren't what was expected: what was there, for the next change to be read from a log. */
    unrecognized: [details: {
        what: string;
        outline: string;
    }];
    error: [error: unknown];
};
/**
 * A YouTube live chat that keeps itself connected: it finds what a channel
 * is broadcasting and follows it stream after stream, reads its chat every
 * couple of seconds (switching to the signed-in session when only members
 * may read it), waits for a waiting room to go live, watches for the next
 * stream once one ends, and connects again when the connection fails.
 *
 * Signed in, it also writes, moderates and pins, through each message's own
 * menu, as the streamer would click it.
 *
 * @example
 * const youtube = await YouTube.create({ cookies });
 * const chat = youtube.liveChat({ channel: '@streamer' });
 * chat.on('message', (message) => console.log(`${message.author.name}: ${message.text}`));
 * chat.on('live', (video) => console.log(`${video.title} is live`));
 * chat.start();
 */
export declare class LiveChat extends Emitter<LiveChatEvents> {
    #private;
    constructor(options: LiveChatOptions);
    /** The chat being read: its video, or null while not connected. */
    get video(): Video | null;
    get videoId(): string | null;
    get connected(): boolean;
    get running(): boolean;
    /** The signed-in account's channel id, once something it sent came back. */
    get selfChannelId(): string | null;
    /** What's pinned in the chat, as its banner says. */
    get pinned(): PinnedMessage | null;
    /** Whether the account may pin (only a channel's owner may); null until a message's menu said. */
    get canPin(): boolean | null;
    /** Connect, and keep connected until {@link stop}. */
    start(): void;
    stop(): void;
    /** The current video, read again (its category or title may have changed). */
    refreshVideo(): Promise<Video | null>;
    /** Write in chat as the signed-in account. */
    sendMessage(text: string): Promise<ChatResult<{
        messageId: string | null;
    }>>;
    /**
     * Delete a message, or time out or ban who wrote it, through the message's
     * own menu: the account must moderate the channel. A timeout is the length
     * YouTube offers closest to `seconds` (said back), five minutes without one.
     */
    moderate(messageId: string, kind: ModerationKind, { seconds }?: {
        seconds?: number | null;
    }): Promise<ChatResult<{
        seconds?: number;
    }>>;
    /**
     * End a timeout as early as YouTube allows: it has no way to lift one, so
     * this gives a new one of the shortest length offered (ten seconds),
     * through one of their messages.
     */
    shortenTimeout(messageId: string): Promise<ChatResult<{
        seconds?: number;
    }>>;
    /** Pin a message at the top of the chat, from its menu. Only a channel's owner may. */
    pin(messageId: string): Promise<ChatResult>;
    /** Unpin what's pinned, from its banner's menu. */
    unpin(): Promise<ChatResult>;
    /** Write a message and pin it. Not without the owner's "pin": it would sit there unpinned. */
    sendAndPin(text: string): Promise<ChatResult<{
        messageId: string;
    }>>;
}
export default LiveChat;
//# sourceMappingURL=liveChat.d.ts.map