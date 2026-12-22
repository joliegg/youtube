import { describe, expect, test } from 'bun:test';

import {
  giftArtworkName,
  giftCountOf,
  giftImageOf,
  giftJewels,
  giftNameOf,
  memberMonthsOf,
  normalizeGiftName,
  parsePurchaseAmount,
  superChatTier,
} from '../src/index.js';

describe('amounts', () => {
  test('the number and currency in YouTube\'s amounts', () => {
    expect(parsePurchaseAmount('MX$100.00')).toEqual({ amount: 100, currency: 'MXN' });
    expect(parsePurchaseAmount('$5.00')).toEqual({ amount: 5, currency: 'USD' });
    expect(parsePurchaseAmount('€4,99')).toEqual({ amount: 4.99, currency: 'EUR' });
    expect(parsePurchaseAmount('¥1,500')).toEqual({ amount: 1500, currency: 'JPY' });
    expect(parsePurchaseAmount('CLP 1.000')).toEqual({ amount: 1000, currency: 'CLP' });
    expect(parsePurchaseAmount('R$ 25,00')).toEqual({ amount: 25, currency: 'BRL' });
    expect(parsePurchaseAmount('ARS 1.234,56')).toEqual({ amount: 1234.56, currency: 'ARS' });
    expect(parsePurchaseAmount('')).toEqual({ amount: null, currency: null });
    expect(parsePurchaseAmount(undefined)).toEqual({ amount: null, currency: null });
  });

  test('a Super Chat\'s tier by its colour', () => {
    expect(superChatTier(0xff1e88e5)).toBe('blue');
    expect(superChatTier(0xffffca28)).toBe('yellow');
    expect(superChatTier(0xffe62117)).toBe('red');
    expect(superChatTier(0xff123456)).toBeNull();
    expect(superChatTier(undefined)).toBeNull();
  });

  test('a milestone\'s months, and how many memberships were given', () => {
    expect(memberMonthsOf('Member for 1 month')).toBe(1);
    expect(memberMonthsOf('Member for 24 months')).toBe(24);
    expect(memberMonthsOf('Welcome to Stars!')).toBeNull();
    expect(giftCountOf('Sent 5 Stars gift memberships')).toBe(5);
    expect(giftCountOf('Regaló 1.000 membresías')).toBe(1000);
    expect(giftCountOf('Sent a Stars gift membership')).toBe(1);
  });
});

describe('Gifts', () => {
  const gift = {
    text: { content: 'sent Party hat' },
    gift_image: {
      sources: [
        { url: '//www.gstatic.com/youtube/img/pdg/gift/assets/party_hat_320x320.png=w480-h480', width: 480 },
        { url: '//www.gstatic.com/youtube/img/pdg/gift/assets/party_hat_320x320.png=w640-h640', width: 640 },
      ],
    },
    gift_image_a11y_label: '@Viewer sent a gift, Party hat',
  };

  test('which Gift it is, and its artwork', () => {
    expect(giftNameOf(gift)).toBe('Party hat');
    expect(giftNameOf({ ...gift, gift_image_a11y_label: undefined })).toBe('Party hat');
    expect(giftNameOf({ text: { content: '' } })).toBeNull();
    expect(giftImageOf(gift)).toBe('https://www.gstatic.com/youtube/img/pdg/gift/assets/party_hat_320x320.png=w640-h640');
    expect(giftImageOf({})).toBeNull();
  });

  test('what a Gift costs: by its artwork first, then its name', () => {
    expect(giftJewels('Party hat', giftImageOf(gift))).toBe(20);

    // The file "guitar" is the Rock star; the Gift named Guitar is another.
    expect(giftJewels('Guitar', '//www.gstatic.com/youtube/img/pdg/gift/assets/guitar.png=w640-h640')).toBe(7800);
    expect(giftJewels('Guitar')).toBe(1000);

    // Another region's Gift, by name.
    expect(giftJewels('888')).toBe(888);

    // Two Gifts with that name elsewhere: no guess.
    expect(giftJewels('Microphone')).toBeNull();
    expect(giftJewels('  PARTY   hat ')).toBe(20);
    expect(giftJewels(null)).toBeNull();
    expect(normalizeGiftName('  Spill   the Tea ')).toBe('spill the tea');
    expect(giftArtworkName('https://example.com/party_hat.png')).toBe('');
  });
});
