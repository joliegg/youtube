/**
 * Reading live chat: what each of youtubei.js's chat actions says, in the
 * library's own shapes. Pure functions, with no requests.
 *
 * @module
 */

import { giftJewels } from './gifts.js';
import { IMAGE_SIZES, largestImage } from './images.js';
import { giftCountOf, giftImageOf, giftNameOf, memberMonthsOf, parsePurchaseAmount, superChatTier } from './monetization.js';
import { runToString, textToString } from './text.js';
import type { TextNode } from './text.js';
import type { ChatAuthor, ChatBadge, ChatBadgeName, ChatEmote, ChatEvent, ChatMessage, PaidItem, PaidKind, PinnedMessage } from './types.js';

/** A badge's icon, and what it means. */
export const BADGE_ICON_TYPES: Readonly<Record<string, ChatBadgeName>> = Object.freeze({
  OWNER: 'owner',
  MODERATOR: 'moderator',
  SPONSOR: 'member',
  VERIFIED: 'verified',
});

/** The chat items that are money or a membership changing hands, by youtubei.js's type. */
export const PAID_ITEM_TYPES: Readonly<Record<string, PaidKind>> = Object.freeze({
  LiveChatPaidMessage: 'superchat',
  LiveChatPaidSticker: 'supersticker',
  LiveChatMembershipItem: 'member',
  LiveChatSponsorshipsGiftPurchaseAnnouncement: 'giftmember',

  // A Gift (giftMessageViewModel), which youtubei.js has no class for and
  // names after its key. It says which Gift and who sent it, not its price.
  GiftMessageView: 'gift',
});

// What youtubei.js names an author whose channel id it couldn't read: taken
// as an id, everyone so named would be one person.
const UNKNOWN_AUTHOR_ID = 'N/A';

export interface ReadOptions {
  /**
   * Whether the signed-in account wrote it, by its author's channel id and
   * text (see {@link LiveChat}, which knows what it sent).
   */
  isSelf?: (channelId: string, text: string) => boolean;
}

/** A name without the "@" of a handle ("@streamer" → "streamer"). */
export const authorName = (name: unknown): string => {
  const text = typeof name === 'string' ? name : textToString(name as TextNode);
  return text.trim().replace(/^@/, '');
};

/**
 * What a badge is: by its icon, or a member's, which has none (it's the
 * channel's own image); null for one this doesn't know.
 */
export const badgeNameOf = (badge: any): ChatBadgeName | null => {
  const name = BADGE_ICON_TYPES[badge?.icon_type];

  if (name) {
    return name;
  }

  if (!badge?.icon_type && Array.isArray(badge?.custom_thumbnail) && badge.custom_thumbnail.length > 0) {
    return 'member';
  }

  return null;
};

const readBadge = (badge: any): ChatBadge | null => {
  const name = badgeNameOf(badge);

  if (!name) {
    return null;
  }

  return {
    name,
    label: typeof badge.tooltip === 'string' ? badge.tooltip : typeof badge.label === 'string' ? badge.label : '',
    imageUrl: largestImage(badge.custom_thumbnail, IMAGE_SIZES.badge),
  };
};

/** Someone in chat, from youtubei.js's Author (or anything shaped like it). */
export const readAuthor = (author: any): ChatAuthor => {
  const id = typeof author?.id === 'string' && author.id !== UNKNOWN_AUTHOR_ID ? author.id : '';
  const badges = (Array.isArray(author?.badges) ? author.badges : []).map(readBadge).filter((badge: ChatBadge | null): badge is ChatBadge => badge !== null);
  const has = (name: ChatBadgeName): boolean => badges.some((badge: ChatBadge) => badge.name === name);

  return {
    channelId: id,
    name: authorName(author?.name),

    // Chat sends 64 pixels at most; youtubei.js's best_thumbnail is the smallest.
    avatarUrl: largestImage(author?.thumbnails, IMAGE_SIZES.avatar),
    badges,
    isOwner: has('owner'),
    isModerator: has('moderator') || author?.is_moderator === true,
    isMember: has('member'),
    isVerified: has('verified') || author?.is_verified === true,
  };
};

/**
 * The emotes in a Text, by their place in the words {@link textToString}
 * reads from it, so each one's `name` is `text.substring(start, end + 1)`.
 */
export const readEmotes = (message: TextNode | null | undefined): ChatEmote[] => {
  const emotes: ChatEmote[] = [];
  let offset = 0;

  for (const run of Array.isArray(message?.runs) ? message.runs : []) {
    const text = runToString(run);

    if (run?.emoji) {
      const emote: ChatEmote = { id: String(run.emoji.emoji_id ?? ''), name: text, start: offset, end: offset + text.length - 1 };
      const url = largestImage(run.emoji.image, IMAGE_SIZES.emoji);

      if (url) {
        emote.url = url;
      }

      emotes.push(emote);
    }

    offset += text.length;
  }

  return emotes;
};

const sentAtOf = (item: any): number | null => {
  if (Number.isFinite(item?.timestamp) && item.timestamp > 0) {
    return item.timestamp;
  }

  const microseconds = Number(item?.timestamp_usec);
  return Number.isFinite(microseconds) && microseconds > 0 ? Math.floor(microseconds / 1000) : null;
};

/** A chat message, from youtubei.js's LiveChatTextMessage. */
export const readChatMessage = (item: any, { isSelf }: ReadOptions = {}): ChatMessage => {
  const author = readAuthor(item?.author);
  const text = textToString(item?.message);

  return {
    type: 'message',
    id: typeof item?.id === 'string' ? item.id : '',
    author,
    text,
    emotes: readEmotes(item?.message),
    sentAt: sentAtOf(item),
    self: isSelf?.(author.channelId, text) === true,
    item,
  };
};

// Who sent a paid item: a gift purchase names them in its header, a Gift
// next to its avatar (without a channel id).
const paidAuthorOf = (item: any): any => {
  if (item?.author) {
    return item.author;
  }

  if (typeof item?.author_name?.content === 'string') {
    return { id: '', name: item.author_name.content, thumbnails: item.author_avatar?.image ?? [], badges: [] };
  }

  const header = item?.header;
  return {
    id: item?.author_external_channel_id ?? '',
    name: header?.author_name,
    thumbnails: header?.author_photo ?? [],
    badges: header?.author_badges ?? [],
  };
};

const headlineOf = (kind: PaidKind, item: any): string => {
  if (kind === 'giftmember') {
    return textToString(item.header?.primary_text);
  }

  return [item.header_primary_text, item.header_subtext].map(textToString).filter(Boolean).join(' · ');
};

/**
 * Money or a membership changing hands, from one of youtubei.js's paid chat
 * items (see {@link PAID_ITEM_TYPES}); null for anything else.
 */
export const readPaidItem = (item: any, { isSelf }: ReadOptions = {}): PaidItem | null => {
  const kind = PAID_ITEM_TYPES[item?.type];

  if (!kind) {
    return null;
  }

  const author = readAuthor(paidAuthorOf(item));
  const base = { type: 'paid' as const, kind, id: typeof item.id === 'string' ? item.id : '', author, sentAt: sentAtOf(item), item };

  if (kind === 'gift') {
    const giftName = giftNameOf(item);
    const imageUrl = giftImageOf(item);

    return {
      ...base,

      // A Gift carries no words of its own.
      text: '',
      emotes: [],
      self: isSelf?.(author.channelId, '') === true,
      amountText: '',
      amount: null,
      currency: null,
      tier: null,
      imageUrl,
      headline: giftName ?? '',
      giftName,
      jewels: giftJewels(giftName, imageUrl),
      giftCount: null,
      memberMonths: null,
      milestone: false,
    };
  }

  const amountText = typeof item.purchase_amount === 'string' ? item.purchase_amount : '';
  const headline = headlineOf(kind, item);
  const text = textToString(item.message);
  const milestoneText = textToString(item.header_primary_text);

  return {
    ...base,

    // A Super Chat may have no note, a sticker never has one, and a
    // milestone may carry the member's own words.
    text,
    emotes: readEmotes(item.message),
    self: isSelf?.(author.channelId, text) === true,
    amountText,
    ...parsePurchaseAmount(amountText),
    tier: kind === 'superchat' ? superChatTier(item.header_background_color) : kind === 'supersticker' ? superChatTier(item.money_chip_background_color) : null,

    // Chat sends stickers at 80 pixels at most.
    imageUrl: kind === 'supersticker' ? largestImage(item.sticker, IMAGE_SIZES.sticker) : null,
    headline,
    giftName: null,
    jewels: null,

    // YouTube says how many only in words.
    giftCount: kind === 'giftmember' ? giftCountOf(headline) : null,
    memberMonths: kind === 'member' ? memberMonthsOf(milestoneText) : null,

    // A member sharing their milestone ("Member for 6 months"), which a new
    // membership doesn't have: a renewal, not a purchase made now.
    milestone: kind === 'member' && Boolean(milestoneText),
  };
};

/** What's pinned, from a banner's message; null when it isn't a message. */
export const readPinnedMessage = (message: any): PinnedMessage | null => {
  if (!message?.id) {
    return null;
  }

  return {
    messageId: message.id,
    text: textToString(message.message),
    author: readAuthor(message.author),
  };
};

/**
 * What one of youtubei.js's chat actions says; null for what this doesn't
 * read (tickers, which repeat every Super Chat for the bar above chat;
 * polls; YouTube's own notices…).
 */
export const readChatAction = (action: any, options: ReadOptions = {}): ChatEvent | null => {
  switch (action?.type) {
    case 'AddChatItemAction': {
      const item = action.item;

      if (item?.type === 'LiveChatTextMessage') {
        return readChatMessage(item, options);
      }

      return readPaidItem(item, options);
    }

    case 'MarkChatItemAsDeletedAction':
    case 'RemoveChatItemAction': {
      return action.target_item_id ? { type: 'deleted', messageId: action.target_item_id } : null;
    }

    // Everything someone wrote, gone: a timeout or a ban (YouTube doesn't say which).
    case 'MarkChatItemsByAuthorAsDeletedAction':
    case 'RemoveChatItemByAuthorAction': {
      return action.external_channel_id ? { type: 'authorRemoved', channelId: action.external_channel_id } : null;
    }

    case 'AddBannerToLiveChatCommand': {
      const banner = action.banner;
      const message = banner?.contents;
      const isPin = String(banner?.banner_type ?? '').includes('PINNED') || message?.type === 'LiveChatTextMessage';
      const pin = isPin ? readPinnedMessage(message) : null;
      return pin ? { type: 'pinned', pin, bannerId: banner?.action_id ?? null } : null;
    }

    case 'RemoveBannerForLiveChatCommand': {
      return { type: 'unpinned', bannerId: action.target_action_id ?? null };
    }

    default: {
      return null;
    }
  }
};
