import { describe, expect, test } from 'bun:test';

import { chooseCall, findMenuOption, findModerationCalls, findOption, opensDialog, outline, PIN_ICONS, PIN_WORDS, secondsIn, shortestCall, UNPIN_WORDS } from '../src/index.js';

// A timeout's dialog, as YouTube sends it (anonymized): a length to choose, each with its call.
const TIMEOUT_DIALOG = {
  showEngagementPanelEndpoint: {
    engagementPanel: {
      liveChatDialogRenderer: {
        title: { simpleText: 'Poner en tiempo de espera' },
        options: [
          { optionText: { simpleText: '10 segundos' }, commandMetadata: { webCommandMetadata: { apiUrl: '/youtubei/v1/live_chat/moderate' } }, moderateLiveChatEndpoint: { params: 'ten-seconds' } },
          { optionText: { simpleText: '5 minutos' }, commandMetadata: { webCommandMetadata: { apiUrl: '/youtubei/v1/live_chat/moderate' } }, moderateLiveChatEndpoint: { params: 'five-minutes' } },
          { optionText: { runs: [{ text: '24 horas' }] }, commandMetadata: { webCommandMetadata: { apiUrl: '/youtubei/v1/live_chat/moderate' } }, moderateLiveChatEndpoint: { params: 'a-day' } },
        ],
        trackingParams: 'secret-tracking',
      },
    },
  },
};

describe('moderation dialogs', () => {
  test('the lengths YouTube\'s words say', () => {
    expect(secondsIn('10 segundos')).toBe(10);
    expect(secondsIn('5 minutes')).toBe(300);
    expect(secondsIn('24 horas')).toBe(86_400);
    expect(secondsIn('1,5 días')).toBe(129_600);
    expect(secondsIn('Eliminar')).toBeNull();
  });

  test('every moderation call in a dialog, with its words and length', () => {
    expect(findModerationCalls(TIMEOUT_DIALOG)).toEqual([
      { path: '/live_chat/moderate', params: 'ten-seconds', label: '10 segundos', seconds: 10 },
      { path: '/live_chat/moderate', params: 'five-minutes', label: '5 minutos', seconds: 300 },
      { path: '/live_chat/moderate', params: 'a-day', label: '24 horas', seconds: 86_400 },
    ]);
  });

  test('the length closest to the one asked for, five minutes without one, and the shortest', () => {
    const calls = findModerationCalls(TIMEOUT_DIALOG);
    expect(chooseCall(calls, 600)?.params).toBe('five-minutes');
    expect(chooseCall(calls, 60 * 60 * 20)?.params).toBe('a-day');
    expect(chooseCall(calls, null)?.params).toBe('five-minutes');
    expect(shortestCall(calls)?.params).toBe('ten-seconds');
  });

  test('a ban\'s confirm has no length: it\'s the last call, and never the shortest timeout', () => {
    const confirm = [{ path: '/live_chat/moderate', params: 'cancel', label: null, seconds: null }, { path: '/live_chat/moderate', params: 'confirm', label: 'Ocultar', seconds: null }];
    expect(chooseCall(confirm, null)?.params).toBe('confirm');
    expect(shortestCall(confirm)).toBeNull();
    expect(chooseCall([], 60)).toBeNull();
  });

  test('a menu option in raw data by its icon, and an outline without params or tracking', () => {
    const menu = { items: [{ menuServiceItemRenderer: { icon: { iconType: 'DELETE' } } }, { menuServiceItemRenderer: { icon: { iconType: 'HOURGLASS' }, serviceEndpoint: TIMEOUT_DIALOG } }] };
    expect(findMenuOption(menu, ['HOURGLASS'])).toBe(menu.items[1]?.menuServiceItemRenderer);
    expect(findMenuOption(menu, ['BLOCK'])).toBeNull();

    const shape = outline(TIMEOUT_DIALOG);
    expect(shape).toContain('5 minutos');
    expect(shape).not.toContain('five-minutes');
    expect(shape).not.toContain('secret-tracking');
  });
});

describe('menus', () => {
  const entries = [
    { icon_type: 'DELETE', text: 'Eliminar' },
    { icon_type: 'KEEP', text: 'Fijar' },
    { icon_type: 'FLAG', text: 'Denunciar' },
  ];

  test('an option by its icon, or else its words', () => {
    expect(findOption(entries, { icons: PIN_ICONS })).toBe('KEEP');
    expect(findOption([{ icon_type: 'SOMETHING', text: 'Fijar mensaje' }], { icons: PIN_ICONS, words: PIN_WORDS, avoid: UNPIN_WORDS })).toBe('SOMETHING');
    expect(findOption([{ icon_type: 'SOMETHING', text: 'Dejar de fijar' }], { icons: PIN_ICONS, words: PIN_WORDS, avoid: UNPIN_WORDS })).toBeNull();
    expect(findOption(entries, { icons: ['BLOCK'] })).toBeNull();
  });

  test('an option that opens a dialog instead of calling YouTube', () => {
    expect(opensDialog({ endpoint: { command: { getApiPath: () => 'live_chat/moderate' } } })).toBe(false);
    expect(opensDialog({ endpoint: { command: { type: 'ShowEngagementPanelEndpoint' } } })).toBe(true);
    expect(opensDialog({ endpoint: { command: { commands: [{ getApiPath: () => 'x' }, { type: 'OpenPopupAction' }] } } })).toBe(true);
    expect(opensDialog(undefined)).toBe(false);
  });
});
