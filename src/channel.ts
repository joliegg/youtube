/**
 * Finding what a channel is broadcasting right now.
 *
 * @module
 */

import { channelPath } from './identifiers.js';
import type { Session } from './session.js';

// How a channel's Live tab marks the video broadcasting right now, public
// or members-only alike: a style, not a word, so any language reads it.
const LIVE_BADGE_STYLE = 'THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE';

const hasLiveBadge = (node: unknown): boolean => {
  if (Array.isArray(node)) {
    return node.some(hasLiveBadge);
  }

  if (!node || typeof node !== 'object') {
    return false;
  }

  if ((node as any).thumbnailBadgeViewModel?.badgeStyle === LIVE_BADGE_STYLE) {
    return true;
  }

  return Object.values(node).some(hasLiveBadge);
};

/**
 * The first video in a channel tab's raw data whose thumbnail has the live
 * badge (items come newest first); null when none has.
 */
export const findLiveLockup = (node: unknown): string | null => {
  if (Array.isArray(node)) {
    for (const child of node) {
      const videoId = findLiveLockup(child);

      if (videoId) {
        return videoId;
      }
    }

    return null;
  }

  if (!node || typeof node !== 'object') {
    return null;
  }

  const lockup = (node as any).lockupViewModel;

  if (typeof lockup?.contentId === 'string' && lockup.contentId && hasLiveBadge(lockup.contentImage)) {
    return lockup.contentId;
  }

  return findLiveLockup(Object.values(node));
};

// What the channel's Live tab marks as broadcasting, read from its raw data
// (youtubei.js trails behind the tab's format, and only the badge is needed).
const findOnLiveTab = async (session: Session, path: string): Promise<string | null> => {
  const endpoint = await session.resolveURL(`https://www.youtube.com/${path}/streams`);
  const browseId = endpoint?.payload?.browseId;

  if (!browseId) {
    return null;
  }

  const response = await session.actions.execute('/browse', { browseId, params: endpoint.payload.params });
  return findLiveLockup(response?.data);
};

/**
 * The video a channel (a channel id or a handle) is broadcasting, or its
 * waiting room; null when it has neither.
 *
 * The Live tab is asked first: a channel's /live address names one video
 * only, and not always the one broadcasting (with a public stream scheduled
 * for later, it names that waiting room while a members-only stream is
 * live). /live still finds a waiting room, and only names a video while the
 * channel has one: an offline channel's leads to its page instead.
 */
export const findLiveVideo = async (session: Session, channel: string): Promise<string | null> => {
  const path = channelPath(channel);

  try {
    const broadcasting = await findOnLiveTab(session, path);

    if (broadcasting) {
      return broadcasting;
    }
  } catch {
    // The tab couldn't be read: /live still can.
  }

  let endpoint: any;

  try {
    endpoint = await session.resolveURL(`https://www.youtube.com/${path}/live`);
  } catch (error) {
    throw new Error(`Couldn't look up what "${channel}" is broadcasting: ${(error as Error)?.message}. A channel id is "UC" and 22 characters, and a handle starts with "@".`, { cause: error });
  }

  const videoId = endpoint?.payload?.videoId;
  return typeof videoId === 'string' && videoId ? videoId : null;
};
