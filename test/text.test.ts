import { describe, expect, test } from 'bun:test';

import { IMAGE_SIZES, imageAt, largestImage, runToString, textOf, textToString, withScheme } from '../src/index.js';
import { parseItem, textItem } from './helpers/fixtures.js';

describe('text', () => {
  test('YouTube\'s raw text, in each of its shapes', () => {
    expect(textOf('hola')).toBe('hola');
    expect(textOf({ simpleText: '5 minutos' })).toBe('5 minutos');
    expect(textOf({ runs: [{ text: 'Member for ' }, { text: '6' }, { text: ' months' }] })).toBe('Member for 6 months');
    expect(textOf({ content: '@Ana ' })).toBe('@Ana ');
    expect(textOf(null)).toBe('');
    expect(textOf(7)).toBe('');
  });

  test('a channel\'s own emoji read as their shortcut, a standard one as itself', () => {
    const item = parseItem(textItem({
      id: 'm1',
      runs: [
        { text: 'gracias ' },
        { emoji: { emojiId: 'UCteam/abc', shortcuts: [':team-heart:'], isCustomEmoji: true, image: { thumbnails: [] } } },
        { emoji: { emojiId: '💖', shortcuts: [':sparkling_heart:'], image: { thumbnails: [] } } },
      ],
    }));

    expect(textToString(item.message)).toBe('gracias :team-heart:💖');
    expect(runToString({ text: 'hola' })).toBe('hola');
    expect(runToString({})).toBe('');
    expect(runToString(null)).toBe('');
  });

  test('a Text YouTube sent nothing for is empty, not "N/A"', () => {
    expect(textToString({ text: undefined, runs: undefined })).toBe('');
    expect(textToString(null)).toBe('');
  });
});

describe('images', () => {
  test('YouTube\'s images at the size they\'re shown, keeping their other options', () => {
    expect(imageAt('https://yt4.ggpht.com/abc=s64-c-k-c0x00ffffff-no-rj', 176)).toBe('https://yt4.ggpht.com/abc=s176-c-k-c0x00ffffff-no-rj');
    expect(imageAt('https://yt3.ggpht.com/emoji=w24-h24-c-k-nd', 96)).toBe('https://yt3.ggpht.com/emoji=s96-c-k-nd');
    expect(imageAt('//lh3.googleusercontent.com/sticker', 256)).toBe('https://lh3.googleusercontent.com/sticker=s256');
    expect(imageAt('https://i.ytimg.com/vi/x/hqdefault.jpg', 176)).toBe('https://i.ytimg.com/vi/x/hqdefault.jpg');
    expect(imageAt(null, 64)).toBeNull();
    expect(withScheme('//www.gstatic.com/gift.png')).toBe('https://www.gstatic.com/gift.png');
  });

  test('the largest of some thumbnails, whichever way they\'re ordered', () => {
    const thumbnails = [{ url: 'https://yt4.ggpht.com/a=s64', width: 64 }, { url: 'https://yt4.ggpht.com/a=s32', width: 32 }];
    expect(largestImage(thumbnails)).toBe('https://yt4.ggpht.com/a=s64');
    expect(largestImage([...thumbnails].reverse(), IMAGE_SIZES.avatar)).toBe('https://yt4.ggpht.com/a=s176');
    expect(largestImage([])).toBeNull();
    expect(largestImage(undefined)).toBeNull();
  });
});
