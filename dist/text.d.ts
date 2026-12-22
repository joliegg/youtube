/**
 * YouTube's text, as plain strings: raw (straight from YouTube's data) and
 * as youtubei.js parsed it (Text nodes made of runs).
 *
 * @module
 */
/** A run of a youtubei.js Text: words, or an emoji. */
export interface TextRun {
    text?: string;
    emoji?: {
        emoji_id?: string;
        shortcuts?: string[];
        is_custom?: boolean;
        image?: Array<{
            url?: string;
            width?: number;
            height?: number;
        }>;
    };
    toString?: () => string;
}
/** A youtubei.js Text node, or anything shaped like one. */
export interface TextNode {
    text?: string;
    runs?: TextRun[];
    toString?: () => string;
}
/**
 * YouTube's raw text: a string, `{ simpleText }`, `{ runs: [{ text }] }` or
 * `{ content }` (the newer view models).
 */
export declare const textOf: (value: unknown) => string;
/**
 * A run's text. A channel's own emoji (`is_custom`) is its shortcut
 * (`:team-heart:`): youtubei.js gives its id there instead, an opaque
 * `<channel id>/<hash>` that would show as is. A standard emoji is its own
 * character.
 */
export declare const runToString: (run: TextRun | null | undefined) => string;
/**
 * A youtubei.js Text node's words, run by run (so a channel's emoji read as
 * their shortcuts, and positions counted along it match). A Text YouTube
 * sent nothing for is empty, not youtubei.js's "N/A".
 */
export declare const textToString: (node: TextNode | null | undefined) => string;
//# sourceMappingURL=text.d.ts.map