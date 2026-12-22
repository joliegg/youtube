/**
 * What the library hands out: its own shapes, never youtubei.js's nodes
 * (each item keeps its node as `item`, for whatever these leave out).
 *
 * @module
 */
/** A storyboard: the preview frames of a video, laid out in sheets. */
export interface Storyboard {
    /** The address of a sheet, with `$M` where its number goes (see {@link sheetUrl}). */
    templateUrl: string;
    thumbnailWidth: number;
    thumbnailHeight: number;
    /** How many frames there are, across every sheet. */
    thumbnailCount: number;
    /** How many frames a sheet has across, and down. */
    columns: number;
    rows: number;
}
/** What a video says it is. */
export interface Video {
    id: string;
    title: string;
    channelId: string;
    channelName: string;
    thumbnailUrl: string | null;
    /** Broadcasting right now (a waiting room or premiere isn't, though its chat is open). */
    live: boolean;
    /** A waiting room or a premiere, not broadcasting yet. */
    upcoming: boolean;
    /** Just ended: YouTube is still turning the broadcast into a video. */
    processing: boolean;
    /** Only the channel's members may watch (and chat). */
    membersOnly: boolean;
    /** YouTube's category ("Gaming", "Music"…). */
    category: string | null;
    /** The game YouTube shows under a gaming video. */
    game: string | null;
    /** When it began broadcasting (milliseconds), when YouTube says. */
    startedAt: number | null;
    /** Its length; 0 while live or unknown. */
    durationSeconds: number;
    /** Its preview frames, once a finished stream's video has them. */
    storyboard: Storyboard | null;
}
/** A line of a video's transcript. */
export interface TranscriptLine {
    seconds: number;
    text: string;
}
export type ChatBadgeName = 'owner' | 'moderator' | 'member' | 'verified';
/** A badge next to someone's name in chat. */
export interface ChatBadge {
    name: ChatBadgeName;
    /** YouTube's words for it ("Moderator", "Member (6 months)"). */
    label: string;
    /** Its image: a channel's member badges have their own. */
    imageUrl: string | null;
}
/** Who wrote something in chat. */
export interface ChatAuthor {
    /** Their channel id; empty when YouTube doesn't say (a Gift's sender). */
    channelId: string;
    /** Their name, without the "@" of a handle. */
    name: string;
    /** Their picture, big enough to show on a stream. */
    avatarUrl: string | null;
    badges: ChatBadge[];
    isOwner: boolean;
    isModerator: boolean;
    isMember: boolean;
    isVerified: boolean;
}
/**
 * An emote in a text, by its place in it (end included), so its `name` is
 * `text.substring(start, end + 1)`.
 */
export interface ChatEmote {
    id: string;
    name: string;
    start: number;
    end: number;
    /** Its image, big enough to show on a stream. */
    url?: string;
}
/** A message in chat. */
export interface ChatMessage {
    type: 'message';
    id: string;
    author: ChatAuthor;
    text: string;
    emotes: ChatEmote[];
    /** When YouTube received it, by its clock (milliseconds). */
    sentAt: number | null;
    /** The signed-in account wrote it (see {@link LiveChat.sendMessage}). */
    self: boolean;
    /** youtubei.js's node, for what this leaves out. */
    item: unknown;
}
export type PaidKind = 
/** A Super Chat: money, maybe with words. */
'superchat'
/** A Super Sticker. */
 | 'supersticker'
/** A new membership, or a member sharing their milestone. */
 | 'member'
/** Memberships given to others. */
 | 'giftmember'
/** A Gift, bought with Jewels. */
 | 'gift';
export type SuperChatTier = 'blue' | 'cyan' | 'teal' | 'yellow' | 'orange' | 'magenta' | 'red';
/**
 * Money or a membership changing hands in chat. Its `text` is what they
 * wrote (a Super Chat's note, a milestone's message), empty when they wrote
 * nothing; `headline` is YouTube's own words for it.
 */
export interface PaidItem extends Omit<ChatMessage, 'type'> {
    type: 'paid';
    kind: PaidKind;
    /** The amount as YouTube shows it ("MX$100.00"). */
    amountText: string;
    amount: number | null;
    /** Its ISO code, read from the amount. */
    currency: string | null;
    /** A Super Chat's or Super Sticker's colour, which goes with how much it was. */
    tier: SuperChatTier | null;
    /** A sticker's or a Gift's image. */
    imageUrl: string | null;
    /** YouTube's words for it ("Welcome to Stars!", "Member for 6 months · Stars"). */
    headline: string;
    /** A Gift's name ("Party hat"). */
    giftName: string | null;
    /** What a Gift costs in Jewels, when it's a known one (see {@link giftJewels}). */
    jewels: number | null;
    /** How many memberships were given. */
    giftCount: number | null;
    /** How long a member has been one, when they share their milestone. */
    memberMonths: number | null;
    /** A member sharing their milestone (a renewal), not a membership bought now. */
    milestone: boolean;
}
/** Something in chat: a message, or money changing hands. */
export type ChatItem = ChatMessage | PaidItem;
/** What's pinned at the top of the chat. */
export interface PinnedMessage {
    messageId: string;
    text: string;
    author: ChatAuthor;
}
/** What a chat action is, read (see {@link readChatAction}). */
export type ChatEvent = ChatItem | {
    type: 'deleted';
    messageId: string;
} | {
    type: 'authorRemoved';
    channelId: string;
} | {
    type: 'pinned';
    pin: PinnedMessage;
    bannerId: string | null;
} | {
    type: 'unpinned';
    bannerId: string | null;
};
/**
 * Why something couldn't be done in chat:
 * - `message-gone`: the message isn't one the chat has seen lately;
 * - `offline`: not connected to a chat;
 * - `not-signed-in`: it needs a signed-in session (cookies);
 * - `missing-permission`: the account doesn't moderate this chat;
 * - `owner-only`: only the channel's owner may (pinning);
 * - `not-pinned`: nothing is pinned;
 * - `unsupported`: YouTube's menu doesn't offer it the way it's understood
 *   (its shape changed: what it had is told on `unrecognized`);
 * - `failed`: YouTube didn't take it.
 */
export type ChatFailure = 'message-gone' | 'offline' | 'not-signed-in' | 'missing-permission' | 'owner-only' | 'not-pinned' | 'unsupported' | 'failed';
export type ChatResult<Success extends object = object> = ({
    ok: true;
} & Success) | {
    ok: false;
    reason: ChatFailure;
};
export type ModerationKind = 'delete' | 'timeout' | 'ban';
//# sourceMappingURL=types.d.ts.map