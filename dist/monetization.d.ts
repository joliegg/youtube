/**
 * Reading what paid chat items say in words: their amounts and currencies,
 * Super Chat tiers by colour, a milestone's months, how many memberships a
 * gift gave, and which Gift a Gift is.
 *
 * @module
 */
import type { SuperChatTier } from './types.js';
/**
 * The number and ISO currency in YouTube's amount ("MX$100.00", "¥500",
 * "€4,99"). Both "." and "," are decimal separators somewhere and thousands
 * separators elsewhere: the last one is decimal when what follows it has as
 * many digits as the currency's cents (or two, for an unknown currency).
 */
export declare const parsePurchaseAmount: (formatted: unknown) => {
    amount: number | null;
    currency: string | null;
};
/**
 * A Super Chat's tier, from the colour YouTube gives it (an ARGB number: a
 * Super Chat's header, a Super Sticker's amount). Null for another colour.
 */
export declare const superChatTier: (color: unknown) => SuperChatTier | null;
/** The months in a milestone ("Member for 6 months"); null for words that name none. */
export declare const memberMonthsOf: (text: unknown) => number | null;
/**
 * How many memberships a gift purchase gave ("Sent 5 Stars gift
 * memberships", "Regaló 10 membresías"): the first number in its words, 1
 * when they name none.
 */
export declare const giftCountOf: (text: unknown) => number;
/**
 * Which Gift a Gift is: from its image's description ("@Ana sent a gift,
 * Party hat"), or else its line ("sent Party hat"). Null when neither says.
 */
export declare const giftNameOf: (item: any) => string | null;
/** A Gift's artwork: its largest image. */
export declare const giftImageOf: (item: any) => string | null;
//# sourceMappingURL=monetization.d.ts.map