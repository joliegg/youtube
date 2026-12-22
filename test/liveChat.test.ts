import { describe, expect, test } from 'bun:test';

import { LiveChat, RETRY_DELAYS } from '../src/index.js';
import type { LiveChatEvents } from '../src/index.js';
import { fakeWritingChat, fakeYouTube, manualTimers, settled, videoInfo } from './helpers/fakeYouTube.js';
import type { MenuFixture, VideoFixture } from './helpers/fakeYouTube.js';
import { BOT_ID, chatAnswer, deletedMessage, parseItem, pinnedBanner, removedBanner, superChat, textItem, textMessage } from './helpers/fixtures.js';

const POLL = 2_000;
const RECHECK = 30_000;

const EVENTS: Array<keyof LiveChatEvents> = [
  'connected',
  'live',
  'waiting',
  'offline',
  'message',
  'paid',
  'deleted',
  'authorRemoved',
  'pinned',
  'pinning',
  'ended',
  'reconnecting',
  'unrecognized',
  'error',
];

// The dialog a timeout opens (anonymized): its lengths, each with its call.
const TIMEOUT_DIALOG = {
  liveChatDialogRenderer: {
    options: [10, 300, 86_400].map((seconds) => ({
      optionText: { simpleText: seconds === 10 ? '10 segundos' : seconds === 300 ? '5 minutos' : '24 horas' },
      commandMetadata: { webCommandMetadata: { apiUrl: '/youtubei/v1/live_chat/moderate' } },
      moderateLiveChatEndpoint: { params: `timeout-${seconds}` },
    })),
  },
};

const ONE_CLICK = { command: { getApiPath: () => 'live_chat/moderate' } };

const MODERATOR_MENU: MenuFixture = {
  items: [
    { icon_type: 'DELETE', text: 'Eliminar', endpoint: ONE_CLICK },
    { icon_type: 'HOURGLASS', text: 'Tiempo de espera', endpoint: { command: { type: 'ShowEngagementPanelEndpoint' }, payload: TIMEOUT_DIALOG } },
    { icon_type: 'REMOVE_CIRCLE', text: 'Ocultar usuario', endpoint: ONE_CLICK },
  ],
};

const OWNER_MENU: MenuFixture = { items: [...MODERATOR_MENU.items, { icon_type: 'KEEP', text: 'Fijar', endpoint: ONE_CLICK }] };

interface SetupOptions {
  videos?: Record<string, Partial<VideoFixture>>;
  live?: string | null;
  answers?: unknown[];
  signedIn?: boolean;
  videoId?: string;
  view?: 'top' | 'all';
  menu?: MenuFixture;
  send?: (text: string) => unknown;
}

const setup = ({ videos = {}, live = 'video-1', answers = [], signedIn = true, videoId, view, menu = MODERATOR_MENU, send }: SetupOptions = {}) => {
  const timers = manualTimers();
  const state = { live, videos, answers: [...answers], clock: 1_000_000 };
  const writing = fakeWritingChat({ menu, ...(send ? { send } : {}) });

  const youtube = fakeYouTube({
    live: () => state.live,
    info: (id) => videoInfo({ id, chat: writing.chat, ...state.videos[id] }),
    chat: () => {
      const answer = state.answers.shift();

      if (answer instanceof Error) {
        throw answer;
      }

      return answer ?? chatAnswer([]);
    },
    execute: () => ({ data: {} }),
  });

  const chat = new LiveChat({
    session: youtube.signedIn,
    readingSession: youtube.anonymous,
    signedIn,
    ...(videoId ? { videoId } : { channel: '@streamer' }),
    ...(view ? { view } : {}),
    timers,
    now: () => state.clock,
  });

  const events: Array<[string, ...unknown[]]> = [];

  for (const name of EVENTS) {
    chat.on(name, (...parameters: unknown[]) => {
      events.push([name, ...parameters]);
    });
  }

  const told = (name: string) => events.filter(([event]) => event === name).map(([, ...parameters]) => parameters);
  const reads = () => youtube.calls.filter((call) => call.path === '/live_chat/get_live_chat');
  return { chat, timers, state, writing, youtube, events, told, reads };
};

const joined = (actions: unknown[] = []) => chatAnswer(actions, { header: true });

describe('following a channel\'s live chat', () => {
  test('joins what the channel broadcasts, with what its chat had, then hears what comes', async () => {
    const { chat, timers, told, reads } = setup({
      answers: [
        joined([textMessage({ id: 'm-0', text: 'llegué temprano' })]),
        chatAnswer([textMessage({ id: 'm-1', text: 'hola' }), superChat({ id: 'p-1', text: '¡café!' }), deletedMessage('m-0')]),
      ],
    });

    chat.start();
    await settled();

    expect(told('live')).toEqual([[expect.objectContaining({ id: 'video-1', live: true }), { alreadyLive: true, startedAt: null }]]);
    expect(told('connected')[0]?.[0]).toMatchObject({ video: { id: 'video-1' }, earlier: [{ type: 'message', id: 'm-0', text: 'llegué temprano' }] });
    expect(chat.connected).toBe(true);

    // What the chat already had isn't told as new.
    expect(told('message')).toEqual([]);

    // Public chats are read anonymously, off the account.
    expect(reads()[0]).toMatchObject({ session: 'anonymous', payload: { continuation: 'first-token', parse: true } });
    expect(timers.waiting()).toEqual([POLL]);

    await timers.run(POLL);
    expect(told('message').map(([message]) => (message as { text: string }).text)).toEqual(['hola']);
    expect(told('paid')[0]?.[0]).toMatchObject({ kind: 'superchat', text: '¡café!', amount: 100 });
    expect(told('deleted')).toEqual([['m-0']]);
    expect(reads()[1]?.payload).toMatchObject({ continuation: 'next-token' });
    chat.stop();
    expect(timers.waiting()).toEqual([]);
  });

  test('a waiting room is joined, and told live once it begins, with YouTube\'s start time when it can be trusted', async () => {
    const { chat, timers, state, told } = setup({ videos: { 'video-1': { live: false, upcoming: true } }, answers: [joined()] });

    chat.start();
    await settled();
    expect(told('waiting')).toEqual([[expect.objectContaining({ id: 'video-1', live: false, upcoming: true })]]);
    expect(told('live')).toEqual([]);
    expect(timers.waiting()).toContain(RECHECK);

    // Still waiting on the next look.
    state.clock += RECHECK;
    await timers.run(RECHECK);
    expect(told('live')).toEqual([]);

    // It began between the last two looks.
    const startedAt = state.clock + 10_000;
    state.clock += RECHECK;
    state.videos['video-1'] = { live: true, startedAt };
    await timers.run(RECHECK);
    expect(told('live')).toEqual([[expect.objectContaining({ id: 'video-1', live: true }), { alreadyLive: false, startedAt }]]);
    expect(chat.video?.live).toBe(true);
    chat.stop();
  });

  test('a start time from before the last look saw it waiting isn\'t trusted', async () => {
    const { chat, timers, state, told } = setup({ videos: { 'video-1': { live: false, upcoming: true } }, answers: [joined()] });

    chat.start();
    await settled();
    state.videos['video-1'] = { live: true, startedAt: state.clock - 60_000 };
    state.clock += RECHECK;
    await timers.run(RECHECK);
    expect(told('live')[0]?.[1]).toEqual({ alreadyLive: false, startedAt: null });
    chat.stop();
  });

  test('a channel that isn\'t broadcasting is looked at again, and joined once it is', async () => {
    const { chat, timers, state, told } = setup({ live: null, answers: [joined()] });

    chat.start();
    await settled();
    expect(told('offline')).toEqual([[{ retryIn: RECHECK }]]);
    expect(chat.connected).toBe(false);

    state.live = 'video-2';
    await timers.run(RECHECK);
    expect(told('live')[0]?.[0]).toMatchObject({ id: 'video-2' });
    expect(chat.videoId).toBe('video-2');
    chat.stop();
  });

  test('a stream that ends is told once, and the next one is waited for', async () => {
    // No chat, even read as the signed-in account: it's over.
    const { chat, timers, state, told } = setup({ answers: [joined(), {}, {}] });

    chat.start();
    await settled();
    state.live = null;
    await timers.run(POLL);
    expect(told('ended')).toEqual([[expect.objectContaining({ id: 'video-1' })]]);
    expect(chat.connected).toBe(false);
    expect(chat.running).toBe(true);

    await timers.run(RECHECK);
    expect(told('offline')).toHaveLength(1);
    chat.stop();
  });

  test('a finished video the channel\'s /live still points to is nothing to follow, and its end is told once', async () => {
    const { chat, timers, state, told } = setup({ answers: [joined(), {}, {}] });

    chat.start();
    await settled();
    await timers.run(POLL);
    expect(told('ended')).toHaveLength(1);

    // YouTube still points to it, done broadcasting.
    state.videos['video-1'] = { live: false, upcoming: false };
    await timers.run(RECHECK);
    expect(told('ended')).toHaveLength(1);
    expect(told('waiting')).toEqual([]);
    expect(told('offline')).toEqual([[{ retryIn: RECHECK }]]);
    expect(timers.waiting()).toEqual([RECHECK]);
    chat.stop();
  });

  test('one video\'s chat, when that video is already over', async () => {
    const { chat, told, reads } = setup({ videoId: 'video-9', videos: { 'video-9': { live: false } } });

    chat.start();
    await settled();
    expect(told('ended')).toEqual([[expect.objectContaining({ id: 'video-9' })]]);
    expect(reads()).toEqual([]);
    expect(chat.running).toBe(false);
  });

  test('one video\'s chat is over when its stream ends', async () => {
    const { chat, timers, told } = setup({ videoId: 'video-9', answers: [joined(), {}, {}] });

    chat.start();
    await settled();
    await timers.run(POLL);
    expect(told('ended')).toHaveLength(1);
    expect(chat.running).toBe(false);
    expect(timers.waiting()).toEqual([]);
  });

  test('a few failed reads are waited out; more start over, waiting longer each time in a row', async () => {
    const failure = () => new Error('Request failed with status code 503');
    const { chat, timers, told, youtube } = setup({ answers: [joined(), failure(), chatAnswer([]), failure(), failure(), failure(), joined(), failure(), failure(), failure()] });

    chat.start();
    await settled();

    // One fails, the next works: nothing to start over.
    await timers.run(POLL);
    await timers.run(POLL);
    expect(told('error')).toHaveLength(1);
    expect(told('reconnecting')).toEqual([]);

    // Three in a row: a new connection.
    await timers.run(POLL);
    await timers.run(POLL);
    await timers.run(POLL);
    expect(told('reconnecting')).toEqual([[{ reason: '3 chat reads failed in a row', retryIn: RETRY_DELAYS[0] }]]);
    expect(chat.connected).toBe(false);

    await timers.run(RETRY_DELAYS[0]);
    expect(youtube.calls.filter((call) => call.path === 'info:video-1')).toHaveLength(2);

    // Joined again, but failing still: the wait grows.
    await timers.run(POLL);
    await timers.run(POLL);
    await timers.run(POLL);
    expect(told('reconnecting').at(-1)).toEqual([{ reason: '3 chat reads failed in a row', retryIn: RETRY_DELAYS[0] }]);
    chat.stop();
  });

  test('connecting again and again without luck waits longer each time, then keeps trying at the longest', async () => {
    const { chat, timers, state, told } = setup();
    state.videos['video-1'] = { chat: null };

    chat.start();
    await settled();

    for (const delay of [...RETRY_DELAYS, RETRY_DELAYS.at(-1) as number]) {
      expect(told('reconnecting').at(-1)?.[0]).toMatchObject({ reason: 'it couldn\'t connect', retryIn: delay });
      await timers.run(delay);
    }

    expect((told('error')[0]?.[0] as Error).message).toContain('Live chat isn\'t available for video video-1');
    chat.stop();
  });

  test('a chat only members may read is read as the signed-in member', async () => {
    const { chat, timers, reads } = setup({ answers: [new Error('Request failed with status code 403'), joined()] });

    chat.start();
    await settled();
    expect(reads().map((call) => call.session)).toEqual(['anonymous', 'signed-in']);
    expect(chat.connected).toBe(true);
    await timers.run(POLL);
    expect(reads().at(-1)?.session).toBe('signed-in');
    chat.stop();

    const members = setup({ videos: { 'video-1': { membersOnly: true } }, answers: [joined()] });
    members.chat.start();
    await settled();
    expect(members.reads()[0]?.session).toBe('signed-in');
    members.chat.stop();
  });

  test('every message by default: YouTube\'s other view, from what the chat had there', async () => {
    const { chat, told, reads } = setup({
      answers: [chatAnswer([textMessage({ id: 'top-1' })], { header: true, views: true }), chatAnswer([textMessage({ id: 'all-1' }), textMessage({ id: 'all-2' })])],
    });

    chat.start();
    await settled();
    expect(reads().map((call) => call.payload?.continuation)).toEqual(['first-token', 'all-token']);
    expect(told('connected')).toHaveLength(1);
    expect((told('connected')[0]?.[0] as { earlier: Array<{ id: string }> }).earlier.map((item) => item.id)).toEqual(['all-1', 'all-2']);
    chat.stop();
  });

  test('Top chat when asked for, and every message where a chat has only one view', async () => {
    const top = setup({ view: 'top', answers: [chatAnswer([textMessage({ id: 'top-1' })], { header: true, views: true })] });

    top.chat.start();
    await settled();
    expect(top.reads().map((call) => call.payload?.continuation)).toEqual(['first-token']);
    expect((top.told('connected')[0]?.[0] as { earlier: Array<{ id: string }> }).earlier.map((item) => item.id)).toEqual(['top-1']);
    top.chat.stop();

    const single = setup({ answers: [chatAnswer([textMessage({ id: 'only-1' })], { header: true })] });

    single.chat.start();
    await settled();
    expect(single.reads()).toHaveLength(1);
    expect(single.told('connected')).toHaveLength(1);
    single.chat.stop();
  });

  test('what\'s pinned, as its banner says, across a reconnect, until the stream ends', async () => {
    const failure = new Error('socket hang up');
    const pinned = pinnedBanner('banner-1', textItem({ id: 'm-9', text: '¡Reglas del chat en el panel!' }));
    const { chat, timers, told } = setup({ answers: [joined([pinned]), failure, failure, failure, joined([pinned]), chatAnswer([removedBanner('banner-1')])] });

    chat.start();
    await settled();
    expect(chat.pinned).toMatchObject({ messageId: 'm-9', text: '¡Reglas del chat en el panel!' });

    for (let read = 0; read < 3; read += 1) {
      await timers.run(POLL);
    }

    await timers.run(RETRY_DELAYS[0]);
    expect(told('pinned').map(([pin]) => (pin as { messageId: string } | null)?.messageId ?? null)).toEqual(['m-9', 'm-9']);

    await timers.run(POLL);
    expect(chat.pinned).toBeNull();
    expect(told('pinned').at(-1)).toEqual([null]);
    chat.stop();
  });
});

describe('writing and moderating, signed in', () => {
  test('writes as the account, and knows its own messages when they come back', async () => {
    const echo = parseItem(textItem({ id: 'mine-1', channelId: BOT_ID, name: '@ChatBot', text: '¡Hola!' }));
    const { chat, timers, told, writing } = setup({ answers: [joined(), chatAnswer([textMessage({ id: 'mine-1', channelId: BOT_ID, text: '¡Hola!' }), textMessage({ id: 'm-2', text: '¡Hola!' })])], send: () => [{ item: echo }] });

    expect(await chat.sendMessage('¡Hola!')).toEqual({ ok: false, reason: 'offline' });
    chat.start();
    await settled();
    expect(await chat.sendMessage('¡Hola!')).toEqual({ ok: true, messageId: 'mine-1' });
    expect(writing.sent).toEqual(['¡Hola!']);
    expect(chat.selfChannelId).toBe(BOT_ID);

    await timers.run(POLL);
    expect(told('message').map(([message]) => [(message as { id: string }).id, (message as { self: boolean }).self])).toEqual([['mine-1', true], ['m-2', false]]);
    chat.stop();

    const anonymous = setup({ signedIn: false, answers: [joined()] });
    anonymous.chat.start();
    await settled();
    expect(await anonymous.chat.sendMessage('hola')).toEqual({ ok: false, reason: 'not-signed-in' });
    expect(await anonymous.chat.moderate('m-1', 'delete')).toEqual({ ok: false, reason: 'not-signed-in' });
    anonymous.chat.stop();
  });

  test('moderates through each message\'s menu, and timeouts through YouTube\'s dialog', async () => {
    const { chat, writing, youtube } = setup({ answers: [joined([textMessage({ id: 'm-1' })])] });

    chat.start();
    await settled();
    expect(await chat.moderate('m-1', 'delete')).toEqual({ ok: true });
    expect(await chat.moderate('m-1', 'ban')).toEqual({ ok: true });
    expect(writing.selected).toEqual(['DELETE', 'REMOVE_CIRCLE']);

    // The length closest to ten minutes it offers.
    expect(await chat.moderate('m-1', 'timeout', { seconds: 600 })).toEqual({ ok: true, seconds: 300 });
    expect(await chat.shortenTimeout('m-1')).toEqual({ ok: true, seconds: 10 });
    const moderated = youtube.calls.filter((call) => call.path === '/live_chat/moderate').map((call) => call.payload?.params);
    expect(moderated).toEqual(['timeout-300', 'timeout-10']);

    expect(await chat.moderate('m-404', 'delete')).toEqual({ ok: false, reason: 'message-gone' });
    chat.stop();
  });

  test('without a moderator\'s menu, it says so', async () => {
    const { chat, told } = setup({ answers: [joined([textMessage({ id: 'm-1' })])], menu: { items: [{ icon_type: 'FLAG', text: 'Denunciar' }] } });

    chat.start();
    await settled();
    expect(await chat.moderate('m-1', 'delete')).toEqual({ ok: false, reason: 'missing-permission' });
    expect(told('unrecognized').at(-1)?.[0]).toEqual({ what: 'the "delete" option in a message\'s menu', outline: 'FLAG' });
    chat.stop();
  });

  test('pins only as the channel\'s owner, and finds out which it is from the first message', async () => {
    const moderator = setup({ answers: [joined([textMessage({ id: 'm-1' })])] });

    moderator.chat.start();
    await settled();
    expect(moderator.chat.canPin).toBe(false);
    expect(moderator.told('pinning')).toEqual([[false]]);
    expect(await moderator.chat.sendAndPin('📌 ¡Reglas!')).toEqual({ ok: false, reason: 'owner-only' });
    expect(moderator.writing.sent).toEqual([]);
    moderator.chat.stop();

    const echo = parseItem(textItem({ id: 'mine-1', channelId: BOT_ID, text: '📌 ¡Reglas!' }));
    const pinned = pinnedBanner('banner-1', textItem({ id: 'mine-1', channelId: BOT_ID, text: '📌 ¡Reglas!' }));
    const owner = setup({ menu: OWNER_MENU, answers: [joined([textMessage({ id: 'm-1' })]), chatAnswer([pinned])], send: () => [{ item: echo }] });

    owner.chat.start();
    await settled();
    expect(owner.chat.canPin).toBe(true);
    expect(await owner.chat.sendAndPin('📌 ¡Reglas!')).toEqual({ ok: true, messageId: 'mine-1' });
    expect(owner.writing.selected).toEqual(['KEEP']);

    // Unpinned from its banner's own menu.
    expect(await owner.chat.unpin()).toEqual({ ok: false, reason: 'not-pinned' });
    await owner.timers.run(POLL);
    owner.writing.menu.items.push({ icon_type: 'KEEP_OFF', text: 'Dejar de fijar', endpoint: ONE_CLICK });
    expect(await owner.chat.unpin()).toEqual({ ok: true });
    expect(owner.writing.selected.at(-1)).toBe('KEEP_OFF');
    owner.chat.stop();
  });
});
