import { LiveChat } from './liveChat.js';
import type { LiveChatOptions } from './liveChat.js';
import type { ParserLoggingOptions } from './parserLogging.js';
import type { Session, SessionOptions } from './session.js';
import type { TranscriptLine, Video } from './types.js';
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
export declare class YouTube {
    #private;
    /**
     * @param session - the session that writes and moderates
     * @param readingSession - the one public chats are read with (see {@link LiveChatOptions.readingSession})
     */
    constructor(session: Session, { signedIn, readingSession }?: {
        signedIn?: boolean;
        readingSession?: Session;
    });
    /**
     * Sessions with YouTube: signed in when `cookies` are given, with an
     * anonymous one beside it that reads public chats.
     *
     * @throws {@link CookieError} when the cookies won't sign it in
     */
    static create({ parserLogs, ...options }?: YouTubeOptions): Promise<YouTube>;
    /** The youtubei.js session (an `Innertube`), for what this doesn't cover. */
    get session(): Session;
    get signedIn(): boolean;
    /** The video a channel (a channel id or a handle) is broadcasting, or its waiting room; null when neither. */
    findLiveVideo(channel: string): Promise<string | null>;
    /** What a video says it is. */
    video(videoId: string): Promise<Video>;
    /** What was said in a video, from YouTube's transcript; null when it has none (it often has none for an account like a bot). */
    transcript(videoId: string): Promise<TranscriptLine[] | null>;
    /** A live chat that keeps itself connected (see {@link LiveChat}): {@link LiveChat.start} it. */
    liveChat(options: Omit<LiveChatOptions, 'session' | 'readingSession' | 'signedIn'>): LiveChat;
}
export default YouTube;
//# sourceMappingURL=youtube.d.ts.map