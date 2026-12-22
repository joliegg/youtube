import { describe, expect, test } from 'bun:test';

import { YTNodes } from 'youtubei.js';

import { authorName, badgeNameOf, readAuthor, readChatAction, readChatMessage, readEmotes, readPaidItem } from '../src/index.js';
import {
  badge,
  BOT_ID,
  deletedMessage,
  memberBadge,
  parseAction,
  parseItem,
  pinnedBanner,
  removedAuthor,
  removedBanner,
  superChat,
  textItem,
  textMessage,
  TIMESTAMP_MILLISECONDS,
  VIEWER_ID,
} from './helpers/fixtures.js';

const AUTHOR = { authorName: { simpleText: '@ana' }, authorExternalChannelId: VIEWER_ID, authorPhoto: { thumbnails: [] } };
const MENU = { contextMenuEndpoint: {}, contextMenuAccessibility: { accessibilityData: { label: 'Chat actions' } }, timestampUsec: '1797000000000000' };

describe('messages', () => {
  test('a message: who wrote it, with their badges, and when', () => {
    const action = parseAction(textMessage({ id: 'm-1', text: 'hola a todes', badges: [badge('MODERATOR', 'Moderator'), memberBadge()] }));
    const message = readChatAction(action);

    expect(message).toMatchObject({
      type: 'message',
      id: 'm-1',
      text: 'hola a todes',
      emotes: [],
      sentAt: TIMESTAMP_MILLISECONDS,
      self: false,
      author: {
        channelId: VIEWER_ID,
        name: 'ana',
        avatarUrl: 'https://yt4.ggpht.com/viewer=s176-c-k-c0x00ffffff-no-rj',
        isOwner: false,
        isModerator: true,
        isMember: true,
        badges: [
          { name: 'moderator', label: 'Moderator', imageUrl: null },
          { name: 'member', label: 'Member (6 months)', imageUrl: 'https://yt3.ggpht.com/badge=s64-c-k' },
        ],
      },
    });

    expect((message as { item: unknown }).item).toBe(action.item);
  });

  test('emotes, by their place in the text, each one\'s name its own words there', () => {
    const item = parseItem(textItem({
      id: 'm-2',
      runs: [
        { text: '💖 hola ' },
        { emoji: { emojiId: 'UCteam/abc', shortcuts: [':team-heart:'], isCustomEmoji: true, image: { thumbnails: [{ url: 'https://yt3.ggpht.com/emoji=w24-h24-c-k-nd', width: 24 }] } } },
        { text: ' fin' },
      ],
    }));

    const message = readChatMessage(item);
    expect(message.text).toBe('💖 hola :team-heart: fin');
    expect(message.emotes).toEqual([{ id: 'UCteam/abc', name: ':team-heart:', start: 8, end: 19, url: 'https://yt3.ggpht.com/emoji=s96-c-k-nd' }]);
    expect(message.text.substring(8, 20)).toBe(':team-heart:');
    expect(readEmotes(null)).toEqual([]);
  });

  test('who the signed-in account is, as the caller knows it', () => {
    const item = parseItem(textItem({ id: 'm-3', channelId: BOT_ID, text: '¡hola!' }));
    expect(readChatMessage(item, { isSelf: (channelId) => channelId === BOT_ID }).self).toBe(true);
    expect(readChatMessage(item).self).toBe(false);
  });

  test('names without a handle\'s "@", badges by their icon, and an author youtubei.js couldn\'t read', () => {
    expect(authorName('@streamer')).toBe('streamer');
    expect(authorName('Legacy Name')).toBe('Legacy Name');
    expect(badgeNameOf({ icon_type: 'OWNER' })).toBe('owner');
    expect(badgeNameOf({ icon_type: 'VERIFIED' })).toBe('verified');
    expect(badgeNameOf({ custom_thumbnail: [{ url: 'x' }] })).toBe('member');
    expect(badgeNameOf({ icon_type: 'SOMETHING_NEW' })).toBeNull();
    expect(readAuthor({ id: 'N/A', name: '@x' }).channelId).toBe('');
    expect(readAuthor(undefined)).toMatchObject({ channelId: '', name: '', avatarUrl: null, badges: [] });
  });
});

describe('paid items', () => {
  test('a Super Chat: its amount, currency, tier and what they wrote', () => {
    const paid = readChatAction(parseAction(superChat({ id: 'p-1', amount: 'MX$100.00', text: '¡para el café!' })));

    expect(paid).toMatchObject({
      type: 'paid',
      kind: 'superchat',
      id: 'p-1',
      text: '¡para el café!',
      amountText: 'MX$100.00',
      amount: 100,
      currency: 'MXN',
      tier: 'yellow',
      author: { name: 'ana', channelId: VIEWER_ID },
      sentAt: TIMESTAMP_MILLISECONDS,
    });
  });

  test('a Super Chat without a note has no words, not "N/A"', () => {
    const paid = readPaidItem(new YTNodes.LiveChatPaidMessage({ ...MENU, ...AUTHOR, id: 'p-2', purchaseAmountText: { simpleText: '$5.00' } }));
    expect(paid?.text).toBe('');
    expect(paid?.currency).toBe('USD');
  });

  test('a Super Sticker, with its image at a size for a stream', () => {
    const paid = readPaidItem(new YTNodes.LiveChatPaidSticker({
      ...MENU,
      ...AUTHOR,
      id: 'p-3',
      purchaseAmountText: { simpleText: '€2,00' },
      moneyChipBackgroundColor: 0xff1de9b6,
      sticker: {
        thumbnails: [{ url: '//lh3.googleusercontent.com/sticker=s40-rp', width: 40 }, { url: '//lh3.googleusercontent.com/sticker=s80-rp', width: 80 }],
        accessibility: { accessibilityData: { label: 'A cat waving' } },
      },
      stickerDisplayWidth: 40,
      stickerDisplayHeight: 40,
    }));

    expect(paid).toMatchObject({ kind: 'supersticker', amount: 2, currency: 'EUR', tier: 'teal', imageUrl: 'https://lh3.googleusercontent.com/sticker=s256-rp' });
  });

  test('a new membership, and a member sharing their milestone', () => {
    const joined = readPaidItem(new YTNodes.LiveChatMembershipItem({ ...MENU, ...AUTHOR, id: 'p-4', headerSubtext: { runs: [{ text: 'Welcome to ' }, { text: 'Stars' }, { text: '!' }] } }));
    expect(joined).toMatchObject({ kind: 'member', headline: 'Welcome to Stars!', memberMonths: null, milestone: false, text: '' });

    const milestone = readPaidItem(new YTNodes.LiveChatMembershipItem({
      ...MENU,
      ...AUTHOR,
      id: 'p-5',
      headerPrimaryText: { runs: [{ text: 'Member for ' }, { text: '14' }, { text: ' months' }] },
      headerSubtext: { simpleText: 'Stars' },
      message: { runs: [{ text: '¡Un año y medio!' }] },
    }));

    expect(milestone).toMatchObject({ kind: 'member', headline: 'Member for 14 months · Stars', memberMonths: 14, milestone: true, text: '¡Un año y medio!' });
  });

  test('memberships given to others, counted from their header, the giver named there', () => {
    const paid = readPaidItem(new YTNodes.LiveChatSponsorshipsGiftPurchaseAnnouncement({
      id: 'p-6',
      timestampUsec: '1797000000000000',
      authorExternalChannelId: VIEWER_ID,
      header: {
        liveChatSponsorshipsHeaderRenderer: {
          ...MENU,
          authorName: { simpleText: '@ana' },
          authorPhoto: { thumbnails: [{ url: 'https://yt4.ggpht.com/ana=s64', width: 64 }] },
          primaryText: { runs: [{ text: 'Sent ' }, { text: '5' }, { text: ' Stars gift memberships' }] },
          image: { thumbnails: [] },
        },
      },
    }));

    expect(paid).toMatchObject({ kind: 'giftmember', giftCount: 5, headline: 'Sent 5 Stars gift memberships', author: { name: 'ana', channelId: VIEWER_ID, avatarUrl: 'https://yt4.ggpht.com/ana=s176' } });
  });

  test('a Gift: which one, its artwork and what it costs, its sender without a channel id', () => {
    const paid = readPaidItem({
      type: 'GiftMessageView',
      id: 'p-7',
      text: { content: 'sent Party hat' },
      author_name: { content: '@Viewer ' },
      author_avatar: { image: [{ url: 'https://yt4.ggpht.com/viewer=s64', width: 64 }, { url: 'https://yt4.ggpht.com/viewer=s32', width: 32 }] },
      gift_image: { sources: [{ url: '//www.gstatic.com/youtube/img/pdg/gift/assets/party_hat_320x320.png=w640-h640', width: 640 }] },
      gift_image_a11y_label: '@Viewer sent a gift, Party hat',
    });

    expect(paid).toMatchObject({
      kind: 'gift',
      giftName: 'Party hat',
      headline: 'Party hat',
      jewels: 20,
      text: '',
      amount: null,
      imageUrl: 'https://www.gstatic.com/youtube/img/pdg/gift/assets/party_hat_320x320.png=w640-h640',
      author: { name: 'Viewer', channelId: '', avatarUrl: 'https://yt4.ggpht.com/viewer=s176' },
    });
  });

  test('anything else isn\'t paid', () => {
    expect(readPaidItem({ type: 'LiveChatViewerEngagementMessage' })).toBeNull();
    expect(readPaidItem(null)).toBeNull();
  });
});

describe('the rest of the chat', () => {
  test('deletions, everything someone wrote removed, and what\'s pinned', () => {
    expect(readChatAction(parseAction(deletedMessage('m-1')))).toEqual({ type: 'deleted', messageId: 'm-1' });
    expect(readChatAction(parseAction(removedAuthor(VIEWER_ID)))).toEqual({ type: 'authorRemoved', channelId: VIEWER_ID });
    expect(readChatAction(parseAction(pinnedBanner('banner-1', textItem({ id: 'm-9', text: '¡Reglas del chat en el panel!' }))))).toMatchObject({
      type: 'pinned',
      bannerId: 'banner-1',
      pin: { messageId: 'm-9', text: '¡Reglas del chat en el panel!', author: { name: 'ana' } },
    });
    expect(readChatAction(parseAction(removedBanner('banner-1')))).toEqual({ type: 'unpinned', bannerId: 'banner-1' });
  });

  test('tickers, which repeat every Super Chat, and what isn\'t read, read as nothing', () => {
    expect(readChatAction({ type: 'AddLiveChatTickerItemAction' })).toBeNull();
    expect(readChatAction({ type: 'AddChatItemAction', item: { type: 'LiveChatViewerEngagementMessage' } })).toBeNull();
    expect(readChatAction(undefined)).toBeNull();
  });
});
