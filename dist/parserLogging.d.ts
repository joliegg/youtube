/**
 * youtubei.js's parser complaints, without the noise.
 *
 * YouTube ships new live chat node types all the time, and youtubei.js
 * reports every one it doesn't know with a long message and a generated
 * class, again for each occurrence (`LiveChatReportModerationStateCommand`
 * comes with almost every chat poll). It handles those itself, so two kinds
 * are dropped: `class_not_found` (an unknown node, made up as it goes) and
 * `class_changed` (a known node grew or lost keys).
 *
 * The rest still tell: `parse` and `typecheck` mean a node came back in a
 * shape youtubei.js couldn't read, and chat messages may be going missing.
 * Each is told once, saying what was expected; the same complaint coming
 * back (chat is asked for again every few seconds) is counted, and told
 * again an hour later with how many times it came back.
 *
 * @module
 */
/** How often the same complaint is told; in between, it's counted. */
export declare const PARSER_REPEAT_MILLISECONDS: number;
/** A youtubei.js parser complaint, as it hands it over. */
export interface ParserReport {
    classname?: string;
    error?: unknown;
    error_type?: string;
    expected?: string | string[];
    classdata?: Record<string, unknown>;
}
/** What's told of a complaint. */
export interface ParserComplaint {
    message: string;
    /** What was expected there, the part of the page, the error, and how many times it came back since last told. */
    details: {
        expected?: string;
        section?: string;
        error?: string;
        repeatsSinceLastTold?: number;
    };
}
export interface ParserLoggingOptions {
    /** Where a complaint goes: `console.warn` by default. */
    log?: (complaint: ParserComplaint) => void;
    now?: () => number;
}
/**
 * A handler for youtubei.js's parser complaints: whether it told one (false
 * when dropped, or counted as a repeat).
 */
export declare const createParserErrorHandler: ({ log, now }?: ParserLoggingOptions) => ({ classname, error, error_type: errorType, expected, classdata }?: ParserReport) => boolean;
/**
 * Quiet youtubei.js's parser complaints, everywhere (its handler is global).
 * Called again, it keeps the first handler.
 */
export declare const quietParserLogs: (options?: ParserLoggingOptions) => void;
//# sourceMappingURL=parserLogging.d.ts.map