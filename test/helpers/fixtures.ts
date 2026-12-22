import { Parser } from 'youtubei.js';

/**
 * YouTube's raw live chat data, as its web client gets it (anonymized), for
 * youtubei.js to parse: the tests read the same nodes the library does.
 */

export const CHANNEL_ID = 'UCstreamer000000000000aa';
export const VIEWER_ID = 'UCviewer0000000000000001';
export const BOT_ID = 'UCbot0000000000000000001';
export const TIMESTAMP_MICROSECONDS = '1797000000000000';
export const TIMESTAMP_MILLISECONDS = 1_797_000_000_000;

export const PHOTO = [
  { url: 'https://yt4.ggpht.com/viewer=s32-c-k-c0x00ffffff-no-rj', width: 32, height: 32 },
  { url: 'https://yt4.ggpht.com/viewer=s64-c-k-c0x00ffffff-no-rj', width: 64, height: 64 },
];

const MENU = {
  contextMenuEndpoint: {
    commandMetadata: { webCommandMetadata: { ignoreNavigation: true } },
    liveChatItemContextMenuEndpoint: { params: 'menu-params' },
  },
  contextMenuAccessibility: { accessibilityData: { label: 'Chat actions' } },
};

const VIEW_SELECTOR = {
  sortFilterSubMenuRenderer: {
    subMenuItems: [
      { title: 'Top chat', selected: true, continuation: { reloadContinuationData: { continuation: 'top-token' } } },
      { title: 'Live chat', selected: false, continuation: { reloadContinuationData: { continuation: 'all-token' } } },
    ],
  },
};

export const badge = (iconType: string, tooltip: string) => {
  return { liveChatAuthorBadgeRenderer: { icon: { iconType }, tooltip } };
};

export const memberBadge = (tooltip = 'Member (6 months)') => {
  return {
    liveChatAuthorBadgeRenderer: {
      customThumbnail: { thumbnails: [{ url: 'https://yt3.ggpht.com/badge=s16-c-k', width: 16, height: 16 }, { url: 'https://yt3.ggpht.com/badge=s32-c-k', width: 32, height: 32 }] },
      tooltip,
    },
  };
};

export interface AuthorFixture {
  name?: string;
  channelId?: string;
  badges?: unknown[];
}

const author = ({ name = '@ana', channelId = VIEWER_ID, badges = [] }: AuthorFixture = {}) => {
  return { authorName: { simpleText: name }, authorExternalChannelId: channelId, authorPhoto: { thumbnails: PHOTO }, authorBadges: badges };
};

/** A message's raw item (what a banner carries too). */
export const textItem = ({ id, text = 'hola', runs, ...who }: { id: string; text?: string; runs?: unknown[] } & AuthorFixture) => {
  return {
    liveChatTextMessageRenderer: {
      id,
      message: { runs: runs ?? [{ text }] },
      timestampUsec: TIMESTAMP_MICROSECONDS,
      ...MENU,
      ...author(who),
    },
  };
};

export const textMessage = (options: Parameters<typeof textItem>[0]) => {
  return { addChatItemAction: { item: textItem(options) } };
};

export const superChat = ({ id, amount = 'MX$100.00', color = 0xffffca28, text = '' }: { id: string; amount?: string; color?: number; text?: string }) => {
  return {
    addChatItemAction: {
      item: {
        liveChatPaidMessageRenderer: {
          id,
          purchaseAmountText: { simpleText: amount },
          headerBackgroundColor: color,
          ...(text ? { message: { runs: [{ text }] } } : {}),
          timestampUsec: TIMESTAMP_MICROSECONDS,
          ...MENU,
          ...author(),
        },
      },
    },
  };
};

export const deletedMessage = (messageId: string) => {
  return { markChatItemAsDeletedAction: { deletedStateMessage: { runs: [{ text: '[message deleted]' }] }, targetItemId: messageId } };
};

export const removedAuthor = (channelId: string) => {
  return { markChatItemsByAuthorAsDeletedAction: { deletedStateMessage: { runs: [{ text: '[message retracted]' }] }, externalChannelId: channelId } };
};

export const pinnedBanner = (bannerId: string, item: unknown) => {
  return {
    addBannerToLiveChatCommand: {
      bannerRenderer: {
        liveChatBannerRenderer: { contents: item, actionId: bannerId, targetId: 'live-chat-banner', isStackable: false, bannerType: 'LIVE_CHAT_BANNER_TYPE_PINNED_MESSAGE' },
      },
    },
  };
};

export const removedBanner = (bannerId: string) => {
  return { removeBannerForLiveChatCommand: { targetActionId: bannerId } };
};

/**
 * A live chat answer, parsed as youtubei.js parses `/live_chat/get_live_chat`:
 * its actions, the token to ask with next, and (on joining) its header,
 * with its view selector ("Top chat", "Live chat") when the chat has both.
 */
export const chatAnswer = (actions: unknown[], { token = 'next-token', header = false, views = false }: { token?: string; header?: boolean; views?: boolean } = {}): any => {
  return Parser.parseResponse({
    continuationContents: {
      liveChatContinuation: {
        continuations: [{ timedContinuationData: { continuation: token, timeoutMs: 10_000 } }],
        actions,
        ...(header ? { header: { liveChatHeaderRenderer: views ? { viewSelector: VIEW_SELECTOR } : {} } } : {}),
      },
    },
  } as never);
};

/** One action, parsed. */
export const parseAction = (raw: unknown): any => {
  return chatAnswer([raw]).continuation_contents.actions[0];
};

/** One item (a message, a paid item…), parsed. */
export const parseItem = (raw: unknown): any => {
  return Parser.parseItem(raw as never);
};
