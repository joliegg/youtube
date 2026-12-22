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
    image?: Array<{ url?: string; width?: number; height?: number }>;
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
export const textOf = (value: unknown): string => {
  if (typeof value === 'string') {
    return value;
  }

  if (!value || typeof value !== 'object') {
    return '';
  }

  const record = value as Record<string, unknown>;

  if (typeof record.simpleText === 'string') {
    return record.simpleText;
  }

  if (Array.isArray(record.runs)) {
    return record.runs.map((run) => (typeof run?.text === 'string' ? run.text : '')).join('');
  }

  return typeof record.content === 'string' ? record.content : '';
};

/**
 * A run's text. A channel's own emoji (`is_custom`) is its shortcut
 * (`:team-heart:`): youtubei.js gives its id there instead, an opaque
 * `<channel id>/<hash>` that would show as is. A standard emoji is its own
 * character.
 */
export const runToString = (run: TextRun | null | undefined): string => {
  if (!run) {
    return '';
  }

  if (run.emoji?.is_custom) {
    const shortcut = run.emoji.shortcuts?.[0];

    if (shortcut) {
      return shortcut;
    }
  }

  if (typeof run.text === 'string') {
    return run.text;
  }

  // Only a node's own toString(): a plain object's would say "[object Object]".
  if (typeof run.toString === 'function' && run.toString !== Object.prototype.toString) {
    return run.toString();
  }

  return '';
};

/**
 * A youtubei.js Text node's words, run by run (so a channel's emoji read as
 * their shortcuts, and positions counted along it match). A Text YouTube
 * sent nothing for is empty, not youtubei.js's "N/A".
 */
export const textToString = (node: TextNode | null | undefined): string => {
  if (!node) {
    return '';
  }

  if (Array.isArray(node.runs)) {
    return node.runs.map(runToString).join('');
  }

  if (typeof node.text === 'string') {
    return node.text;
  }

  if ('text' in node || 'runs' in node) {
    return '';
  }

  return runToString(node as TextRun);
};
