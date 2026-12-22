import { describe, expect, mock, test } from 'bun:test';

import { chooseFrames, createParserErrorHandler, findLiveLockup, findLiveVideo, frameSource, frameTimes, PARSER_REPEAT_MILLISECONDS, readVideo, sheetUrl } from '../src/index.js';
import type { Session } from '../src/index.js';
import { videoInfo } from './helpers/fakeYouTube.js';

const BOARD = { template_url: 'https://i.ytimg.com/sb/x/storyboard3_L2/M$M.jpg', thumbnail_width: 160, thumbnail_height: 90, thumbnail_count: 100, columns: 5, rows: 5 };

describe('videos', () => {
  test('what a video says it is', () => {
    expect(readVideo(videoInfo({ id: 'video-1', membersOnly: true, startedAt: 1_000 }))).toEqual({
      id: 'video-1',
      title: 'Stream video-1',
      channelId: 'UCstreamer000000000000aa',
      channelName: 'Streamer',
      thumbnailUrl: 'https://i.ytimg.com/vi/large.jpg',
      live: true,
      upcoming: false,
      processing: false,
      membersOnly: true,
      category: 'Gaming',
      game: 'Minecraft',
      startedAt: 1_000,
      durationSeconds: 0,
      storyboard: null,
    });
  });

  test('a waiting room isn\'t live, and partial info never reads as live', () => {
    expect(readVideo(videoInfo({ id: 'video-2', live: false, upcoming: true }))).toMatchObject({ live: false, upcoming: true });
    expect(readVideo(null, 'video-3')).toMatchObject({ id: 'video-3', live: false, thumbnailUrl: null, category: null, game: null, startedAt: null });
  });

  test('a finished stream\'s storyboard: its sharpest board, and where each frame is', () => {
    const video = readVideo({
      basic_info: { duration: 1_000, is_post_live_dvr: false },
      storyboards: { boards: [{ ...BOARD, thumbnail_width: 48, thumbnail_count: 100 }, BOARD, { ...BOARD, thumbnail_width: 320, thumbnail_count: 1 }] },
    }, 'video-4');

    const storyboard = video.storyboard!;

    expect(storyboard).toEqual({ templateUrl: BOARD.template_url, thumbnailWidth: 160, thumbnailHeight: 90, thumbnailCount: 100, columns: 5, rows: 5 });
    expect(frameTimes(storyboard, 1_000).slice(0, 3)).toEqual([0, 10, 20]);
    expect(chooseFrames(storyboard, 1_000, 25)).toHaveLength(25);
    expect(chooseFrames(storyboard, 1_000, 25)[1]).toEqual({ index: 4, seconds: 40 });
    expect(frameSource(storyboard, 27)).toEqual({ sheet: 1, left: 320, top: 0 });
    expect(sheetUrl(storyboard, 3)).toBe('https://i.ytimg.com/sb/x/storyboard3_L2/M3.jpg');
  });
});

describe('finding a channel\'s live video', () => {
  const lockup = (contentId: string, live: boolean) => ({
    lockupViewModel: { contentId, contentImage: { thumbnailViewModel: { overlays: [{ thumbnailBadgeViewModel: { badgeStyle: live ? 'THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE' : 'THUMBNAIL_OVERLAY_BADGE_STYLE_DEFAULT' } }] } } },
  });

  test('the first video on the Live tab with the live badge', () => {
    expect(findLiveLockup({ contents: [lockup('waiting-1', false), { items: [lockup('members-1', true), lockup('old-1', true)] }] })).toBe('members-1');
    expect(findLiveLockup({ contents: [lockup('waiting-1', false)] })).toBeNull();
  });

  const session = ({ tab, live, fail = false }: { tab: unknown; live: string | null; fail?: boolean }) => {
    const resolved: string[] = [];

    const fake: Session = {
      actions: { execute: mock(async () => ({ data: tab })) },
      resolveURL: async (url: string) => {
        resolved.push(url);

        if (url.endsWith('/streams')) {
          return { payload: { browseId: 'UCstreamer000000000000aa', params: 'streams-tab' } };
        }

        if (fail) {
          throw new Error('Request failed with status code 400');
        }

        return { payload: live ? { videoId: live } : { browseId: 'UCstreamer000000000000aa' } };
      },
      getInfo: async () => ({}),
    };

    return { fake, resolved };
  };

  test('what the Live tab marks first, then /live (which finds a waiting room too)', async () => {
    const broadcasting = session({ tab: { contents: [lockup('members-1', true)] }, live: 'waiting-1' });
    expect(await findLiveVideo(broadcasting.fake, '@streamer')).toBe('members-1');
    expect(broadcasting.resolved).toEqual(['https://www.youtube.com/@streamer/streams']);

    const waiting = session({ tab: { contents: [lockup('waiting-1', false)] }, live: 'waiting-1' });
    expect(await findLiveVideo(waiting.fake, 'UCstreamer000000000000aa')).toBe('waiting-1');
    expect(waiting.resolved.at(-1)).toBe('https://www.youtube.com/channel/UCstreamer000000000000aa/live');

    expect(await findLiveVideo(session({ tab: {}, live: null }).fake, '@streamer')).toBeNull();
    await expect(findLiveVideo(session({ tab: {}, live: null, fail: true }).fake, '@nadie')).rejects.toThrow('Couldn\'t look up what "@nadie" is broadcasting');
  });
});

describe('youtubei.js\'s parser complaints', () => {
  test('what it heals itself is dropped; the rest told once, then counted', () => {
    let time = 0;
    const told: unknown[] = [];
    const handle = createParserErrorHandler({ log: (complaint) => told.push(complaint), now: () => time });

    expect(handle({ classname: 'LiveChatReportModerationStateCommand', error_type: 'class_not_found' })).toBe(false);
    expect(handle({ classname: 'LiveChatTextMessage', error_type: 'class_changed' })).toBe(false);
    expect(handle({ classname: 'Text', error_type: 'typecheck', expected: ['LiveChatTextMessage', 'LiveChatPaidMessage'], classdata: { targetId: 'live-chat' }, error: new Error('unexpected node') })).toBe(true);
    expect(told).toEqual([{
      message: '[youtube] parser typecheck on Text',
      details: { expected: 'LiveChatTextMessage | LiveChatPaidMessage', section: 'live-chat', error: 'unexpected node' },
    }]);

    expect(handle({ classname: 'Text', error_type: 'typecheck', expected: ['LiveChatTextMessage', 'LiveChatPaidMessage'] })).toBe(false);
    time += PARSER_REPEAT_MILLISECONDS;
    expect(handle({ classname: 'Text', error_type: 'typecheck', expected: ['LiveChatTextMessage', 'LiveChatPaidMessage'] })).toBe(true);
    expect(told.at(-1)).toMatchObject({ details: { repeatsSinceLastTold: 1 } });
  });
});
