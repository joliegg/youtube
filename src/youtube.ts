import { findLiveVideo } from './channel.js';
import { LiveChat } from './liveChat.js';
import type { LiveChatOptions } from './liveChat.js';
import { quietParserLogs } from './parserLogging.js';
import type { ParserLoggingOptions } from './parserLogging.js';
import { createSession } from './session.js';
import type { Session, SessionOptions } from './session.js';
import type { TranscriptLine, Video } from './types.js';
import { readVideo } from './video.js';

export interface YouTubeOptions extends SessionOptions {
  /**
   * Quiet youtubei.js's parser complaints (see {@link quietParserLogs}):
   * true by default; false leaves them as they are, and an object says
   * where they go.
   */
  parserLogs?: boolean | ParserLoggingOptions;
}

/**
 * YouTube, through youtubei.js: what a channel broadcasts, what a video
 * says, and its live chat. Signed in with a browser's cookies, it also
 * writes, moderates and pins in chat.
 *
 * @example
 * const youtube = await YouTube.create({ cookies });
 * const videoId = await youtube.findLiveVideo('@streamer');
 * const chat = youtube.liveChat({ channel: '@streamer' });
 */
export class YouTube {
  readonly #session: Session;
  readonly #readingSession: Session;
  readonly #signedIn: boolean;

  /**
   * @param session - the session that writes and moderates
   * @param readingSession - the one public chats are read with (see {@link LiveChatOptions.readingSession})
   */
  constructor(session: Session, { signedIn = false, readingSession = session }: { signedIn?: boolean; readingSession?: Session } = {}) {
    this.#session = session;
    this.#readingSession = readingSession;
    this.#signedIn = signedIn;
  }

  /**
   * Sessions with YouTube: signed in when `cookies` are given, with an
   * anonymous one beside it that reads public chats.
   *
   * @throws {@link CookieError} when the cookies won't sign it in
   */
  static async create({ parserLogs = true, ...options }: YouTubeOptions = {}): Promise<YouTube> {
    if (parserLogs) {
      quietParserLogs(parserLogs === true ? {} : parserLogs);
    }

    const session = await createSession(options);

    if (!options.cookies) {
      return new YouTube(session);
    }

    const readingSession = await createSession({ ...options, cookies: undefined });
    return new YouTube(session, { signedIn: true, readingSession });
  }

  /** The youtubei.js session (an `Innertube`), for what this doesn't cover. */
  get session(): Session {
    return this.#session;
  }

  get signedIn(): boolean {
    return this.#signedIn;
  }

  /** The video a channel (a channel id or a handle) is broadcasting, or its waiting room; null when neither. */
  findLiveVideo(channel: string): Promise<string | null> {
    return findLiveVideo(this.#session, channel);
  }

  /** What a video says it is. */
  async video(videoId: string): Promise<Video> {
    return readVideo(await this.#session.getInfo(videoId), videoId);
  }

  /** What was said in a video, from YouTube's transcript; null when it has none (it often has none for an account like a bot). */
  async transcript(videoId: string): Promise<TranscriptLine[] | null> {
    try {
      const info = await this.#session.getInfo(videoId);
      const transcript = await info.getTranscript();
      const segments = transcript?.transcript?.content?.body?.initial_segments ?? [];

      const lines = segments
        .map((segment: any) => ({ seconds: Math.floor(Number(segment.start_ms) / 1000), text: segment.snippet?.toString?.()?.trim() ?? '' }))
        .filter((line: TranscriptLine) => Number.isFinite(line.seconds) && line.text);

      return lines.length > 0 ? lines : null;
    } catch {
      return null;
    }
  }

  /** A live chat that keeps itself connected (see {@link LiveChat}): {@link LiveChat.start} it. */
  liveChat(options: Omit<LiveChatOptions, 'session' | 'readingSession' | 'signedIn'>): LiveChat {
    return new LiveChat({ ...options, session: this.#session, readingSession: this.#readingSession, signedIn: this.#signedIn });
  }
}

export default YouTube;
