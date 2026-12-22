/**
 * What YouTube's Gifts cost, in Jewels.
 *
 * YouTube doesn't say what a Gift cost: chat brings only its name (in the
 * session's language, English by default) and its artwork. Its price comes
 * from the gift picker (all 97 Gifts, copied from it on 2026-11-01) and, by
 * name only, from the Gifts other regions get (stogia.jp's list, 2026-10).
 *
 * A Gift is found by its artwork's file first, then by its name, as the two
 * don't always agree: the file "guitar" is the 7,800-Jewel Rock star, while
 * the Gift named Guitar is "get_loud", 1,000. A Gift that isn't here has no
 * price, never a guess.
 *
 * @module
 */
/** A Gift's name as it's looked up: lowercase, one space between words. */
export declare const normalizeGiftName: (name: unknown) => string;
/**
 * A Gift's artwork file, as it's looked up: the last part of its address,
 * without YouTube's size options or its extension
 * (`…/pdg/gift/assets/party_hat_320x320.png=w640-h640` → `party_hat_320x320`).
 */
export declare const giftArtworkName: (url: unknown) => string;
/**
 * What a Gift costs in Jewels, by its artwork's address or else its name;
 * null for one that isn't known.
 */
export declare const giftJewels: (name: string | null | undefined, artworkUrl?: string | null) => number | null;
//# sourceMappingURL=gifts.d.ts.map