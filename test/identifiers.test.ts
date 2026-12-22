import { describe, expect, test } from 'bun:test';

import { channelPath, checkChannel, checkCookies, CookieError, cookieNames, createSession, isChannelId, isHandle, isVideoId } from '../src/index.js';

const SIGNED_IN = 'SID=a; HSID=b; SSID=c; APISID=d; SAPISID=e; __Secure-1PSID=f; PREF=hl=es';

describe('identifiers', () => {
  test('video ids, channel ids and handles', () => {
    expect(isVideoId('jfKfPfyJRdk')).toBe(true);
    expect(isVideoId('jfKfPfyJRd')).toBe(false);
    expect(isVideoId('https://youtu.be/jfKfPfyJRdk')).toBe(false);
    expect(isChannelId('UCSJ4gkVC6NrvII8umztf0Ow')).toBe(true);
    expect(isChannelId('UCSJ4gkVC6NrvII8umztf0O')).toBe(false);
    expect(isHandle('@streamer')).toBe(true);
    expect(isHandle('@ña.ña-ña_')).toBe(true);
    expect(isHandle('streamer')).toBe(false);
  });

  test('what\'s wrong with a channel reference, and its address', () => {
    expect(checkChannel('@streamer')).toBeNull();
    expect(checkChannel('UCSJ4gkVC6NrvII8umztf0Ow')).toBeNull();
    expect(checkChannel('UCtooshort')).toBe('channel-id-length');
    expect(checkChannel('streamer')).toBe('not-a-channel');
    expect(checkChannel('')).toBe('empty');
    expect(channelPath('@streamer')).toBe('@streamer');
    expect(channelPath('UCSJ4gkVC6NrvII8umztf0Ow')).toBe('channel/UCSJ4gkVC6NrvII8umztf0Ow');
  });
});

describe('cookies', () => {
  test('a signed-in browser\'s cookies sign a session in', () => {
    expect(checkCookies(SIGNED_IN)).toEqual({ ok: true, names: ['SID', 'HSID', 'SSID', 'APISID', 'SAPISID', '__Secure-1PSID', 'PREF'] });
    expect(cookieNames('a=1;  b = 2 ;')).toEqual(['a', 'b']);
  });

  test('each way a copied string goes wrong is named', () => {
    expect(checkCookies('SID=abc…')).toEqual({ ok: false, problem: 'truncated' });
    expect(checkCookies('SID=a; SAPISID=é')).toEqual({ ok: false, problem: 'not-ascii', offset: 15 });
    expect(checkCookies('PREF=1; SIDCC=2')).toEqual({ ok: false, problem: 'no-session' });
    expect(checkCookies('SID=a; HSID=b')).toEqual({ ok: false, problem: 'no-signing-cookie' });
  });

  test('a session isn\'t made with cookies that won\'t sign it in', async () => {
    const refused = createSession({ cookies: 'SID=a' });
    await expect(refused).rejects.toBeInstanceOf(CookieError);
    await expect(refused).rejects.toMatchObject({ problem: 'no-signing-cookie' });
  });
});
