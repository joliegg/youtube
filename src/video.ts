/**
 * What a video says it is (live, waiting, members-only, its category) and
 * what a finished stream's video has: its length, when it began, and its
 * storyboard (the preview frames the player shows along the bar).
 *
 * @module
 */

import { withScheme } from './images.js';
import type { Storyboard, Video } from './types.js';

// How a video's own page marks it as members-only.
const MEMBERS_ONLY_BADGE_STYLE = 'BADGE_STYLE_TYPE_MEMBERS_ONLY';

const stringOf = (value: unknown): string => {
  if (typeof value === 'string') {
    return value;
  }

  if (value && typeof value === 'object' && typeof value.toString === 'function' && value.toString !== Object.prototype.toString) {
    const text = value.toString();
    return text === 'N/A' ? '' : text;
  }

  return '';
};

/** The board with the sharpest frames: the widest thumbnails, in more than one frame. */
const readStoryboard = (boards: unknown): Storyboard | null => {
  const candidates = (Array.isArray(boards) ? boards : [])
    .filter((board) => board?.thumbnail_count > 1 && typeof board.template_url === 'string' && board.template_url.includes('$M'))
    .sort((first, second) => second.thumbnail_width - first.thumbnail_width);

  const board = candidates[0];

  if (!board) {
    return null;
  }

  return {
    templateUrl: board.template_url,
    thumbnailWidth: board.thumbnail_width,
    thumbnailHeight: board.thumbnail_height,
    thumbnailCount: board.thumbnail_count,
    columns: board.columns,
    rows: board.rows,
  };
};

/**
 * A video from youtubei.js's VideoInfo. Tolerates partial info (a test's, or
 * an error's): what isn't there reads as unknown, and never as live.
 */
export const readVideo = (info: any, videoId: string = info?.basic_info?.id ?? ''): Video => {
  const basic = info?.basic_info ?? {};
  const thumbnails = Array.isArray(basic.thumbnail) ? basic.thumbnail : [];

  // Highest resolution last, as YouTube orders them.
  const thumbnail = thumbnails.at(-1)?.url;
  const badges = Array.isArray(info?.primary_info?.badges) ? info.primary_info.badges : [];
  const start = basic.start_timestamp;
  const startedAt = start instanceof Date ? start.getTime() : null;
  const category = typeof basic.category === 'string' && basic.category ? basic.category : null;
  const game = stringOf(info?.game_info?.title) || null;

  return {
    id: videoId,
    title: typeof basic.title === 'string' ? basic.title : '',
    channelId: typeof basic.channel_id === 'string' ? basic.channel_id : '',
    channelName: basic.author || basic.channel?.name || '',
    thumbnailUrl: typeof thumbnail === 'string' ? withScheme(thumbnail) : null,

    // Only an explicit "yes" counts: a waiting room or a premiere has a
    // chat before it's broadcasting.
    live: basic.is_live === true,
    upcoming: basic.is_upcoming === true,

    // Just ended: YouTube is still turning the broadcast into a video, whose
    // length may still change, and which has no storyboard or captions yet.
    processing: basic.is_post_live_dvr === true,

    membersOnly: badges.some((badge: any) => badge?.style === MEMBERS_ONLY_BADGE_STYLE),
    category,
    game,
    startedAt: Number.isFinite(startedAt) ? startedAt : null,
    durationSeconds: Number.isFinite(basic.duration) ? basic.duration : 0,
    storyboard: readStoryboard(info?.storyboards?.boards),
  };
};

/**
 * When each storyboard frame was taken, in seconds into the video: YouTube
 * spreads them evenly over the whole video.
 */
export const frameTimes = (storyboard: Storyboard, durationSeconds: number): number[] => {
  const count = storyboard.thumbnailCount;
  return Array.from({ length: count }, (_, index) => Math.round((index * durationSeconds) / count));
};

/**
 * Which frames to show, at most `maximum`: every one when they fit, an even
 * sample of them when the video is too long.
 */
export const chooseFrames = (storyboard: Storyboard, durationSeconds: number, maximum: number): Array<{ index: number; seconds: number }> => {
  const times = frameTimes(storyboard, durationSeconds);
  const step = Math.max(1, Math.ceil(times.length / Math.max(1, maximum)));
  const frames: Array<{ index: number; seconds: number }> = [];

  for (let index = 0; index < times.length; index += step) {
    frames.push({ index, seconds: times[index] as number });
  }

  return frames;
};

/** Where frame `index` is: which of the storyboard's sheets, and where in it. */
export const frameSource = (storyboard: Storyboard, index: number): { sheet: number; left: number; top: number } => {
  const perSheet = storyboard.columns * storyboard.rows;
  const position = index % perSheet;

  return {
    sheet: Math.floor(index / perSheet),
    left: (position % storyboard.columns) * storyboard.thumbnailWidth,
    top: Math.floor(position / storyboard.columns) * storyboard.thumbnailHeight,
  };
};

/** The address of one of the storyboard's sheets (an image of many frames). */
export const sheetUrl = (storyboard: Storyboard, sheet: number): string => {
  return storyboard.templateUrl.replace('$M', String(sheet));
};
