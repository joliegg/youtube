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

import { Parser } from 'youtubei.js';

// Complaints youtubei.js recovers from on its own.
const SELF_HEALING = new Set(['class_not_found', 'class_changed']);

/** How often the same complaint is told; in between, it's counted. */
export const PARSER_REPEAT_MILLISECONDS = 60 * 60_000;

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

const consoleLog = ({ message, details }: ParserComplaint): void => {
  console.warn(message, details);
};

/**
 * A handler for youtubei.js's parser complaints: whether it told one (false
 * when dropped, or counted as a repeat).
 */
export const createParserErrorHandler = ({ log = consoleLog, now = () => Date.now() }: ParserLoggingOptions = {}) => {
  const told = new Map<string, { at: number; repeats: number }>();

  return ({ classname, error, error_type: errorType, expected, classdata }: ParserReport = {}): boolean => {
    if (errorType && SELF_HEALING.has(errorType)) {
      return false;
    }

    const wanted = expected ? [expected].flat().join(' | ') : null;
    const signature = `${errorType}|${classname}|${wanted}`;
    const time = now();
    const last = told.get(signature);

    if (last && time - last.at < PARSER_REPEAT_MILLISECONDS) {
      last.repeats += 1;
      return false;
    }

    told.set(signature, { at: time, repeats: 0 });
    const details: ParserComplaint['details'] = {};

    if (wanted) {
      details.expected = wanted;
    }

    // Which part of the page, when the node says.
    const section = classdata?.targetId ?? classdata?.sectionIdentifier;

    if (typeof section === 'string' && section) {
      details.section = section;
    }

    if (error instanceof Error && error.message) {
      details.error = error.message;
    }

    if (last?.repeats) {
      details.repeatsSinceLastTold = last.repeats;
    }

    log({ message: `[youtube] parser ${errorType || 'error'} on ${classname || 'unknown node'}`, details });
    return true;
  };
};

let installed: ReturnType<typeof createParserErrorHandler> | null = null;

/**
 * Quiet youtubei.js's parser complaints, everywhere (its handler is global).
 * Called again, it keeps the first handler.
 */
export const quietParserLogs = (options: ParserLoggingOptions = {}): void => {
  if (installed) {
    return;
  }

  installed = createParserErrorHandler(options);
  Parser.setParserErrorHandler(installed as Parameters<typeof Parser.setParserErrorHandler>[0]);
};
