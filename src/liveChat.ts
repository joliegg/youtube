import { findLiveVideo } from './channel.js';
import { readChatAction } from './chat.js';
import { Emitter } from './emitter.js';
import {
  chooseCall,
  findMenuOption,
  findModerationCalls,
  findOption,
  menuIcons,
  MODERATION_ICONS,
  opensDialog,
  outline,
  PIN_ICONS,
  PIN_WORDS,
  shortestCall,
  UNPIN_ICONS,
  UNPIN_WORDS,
} from './menus.js';
import type { MenuEntry } from './menus.js';
import type { Session } from './session.js';
import type { ChatFailure, ChatItem, ChatMessage, ChatResult, ModerationKind, PaidItem, PinnedMessage, Video } from './types.js';
import { readVideo } from './video.js';

/** How often chat is asked for by default: within half a second of the fastest YouTube allows, at a modest rate. */
export const POLL_INTERVAL_MILLISECONDS = 2_000;

/** The fastest and slowest chat is asked for. */
export const POLL_INTERVAL_MINIMUM_MILLISECONDS = 250;
export const POLL_INTERVAL_MAXIMUM_MILLISECONDS = 10_000;

/** How often a channel that isn't live, or a waiting room, is looked at again. */
export const RECHECK_MILLISECONDS = 30_000;

/** Waits before connecting again after errors, longer with each in a row (then the last, again and again). */
export const RETRY_DELAYS: readonly number[] = Object.freeze([5_000, 10_000, 20_000, 40_000, 60_000]);

/** How many failed polls in a row start a new connection: a few fail and heal on their own. */
export const ERROR_THRESHOLD = 3;

// How many recent chat items are kept, for moderating their messages.
const RECENT_ITEMS = 1_000;

// How long a sent message is waited for coming back through chat.
const SELF_ECHO_MILLISECONDS = 60_000;

// How far YouTube's start time may run ahead of this clock and still be trusted.
const START_CLOCK_MARGIN_MILLISECONDS = 5_000;

// How many videos are remembered as announced live.
const LIVE_VIDEOS_REMEMBERED = 20;

const CHAT_PATH = '/live_chat/get_live_chat';

/** Which of YouTube's chat views is read: "Top chat" or every message. */
export type ChatView = 'top' | 'all';
const CONTEXT_MENU_PATH = 'live_chat/get_item_context_menu';

export interface LiveChatOptions {
  /** The session that writes, moderates, and reads what only members may: the signed-in one. */
  session: Session;

  /** Whether `session` is signed in: without it, nothing can be sent or moderated. */
  signedIn?: boolean;

  /**
   * The session public chats are read with: an anonymous one keeps the
   * reads (one every couple of seconds, all stream long) off the account.
   * `session` by default; a members-only chat is always read with `session`.
   */
  readingSession?: Session;

  /** Follow what this channel broadcasts (a channel id or a handle), stream after stream. */
  channel?: string;

  /** Or read one video's chat; it ends when the stream does. */
  videoId?: string;

  /**
   * Which of YouTube's views to read: `all` ("Live chat", the default),
   * every message; or `top` ("Top chat", YouTube's own default), which
   * leaves out what it takes for spam.
   */
  view?: ChatView;

  /** How often to ask for chat (see {@link POLL_INTERVAL_MILLISECONDS}). */
  pollIntervalMilliseconds?: number;

  /** How often a channel that isn't live, or a waiting room, is looked at again. */
  recheckMilliseconds?: number;

  retryDelays?: readonly number[];

  /** How many failed polls in a row start a new connection. */
  errorThreshold?: number;

  now?: () => number;

  /** What it waits with: the standard timers by default (a test's own, to move time along). */
  timers?: Timers;
}

/** Timers, like the standard ones. */
export interface Timers {
  setTimeout: (callback: () => void, milliseconds: number) => unknown;
  clearTimeout: (timer: unknown) => void;
}

export interface LiveDetails {
  /** It was already broadcasting when the chat was joined. */
  alreadyLive: boolean;

  /**
   * When it started broadcasting, by YouTube's clock, when that's known to
   * be since it was last seen waiting (and not ahead of this clock); null
   * when it isn't known that well, or it was already live.
   */
  startedAt: number | null;
}

export type LiveChatEvents = {
  /** The chat was joined: `earlier` is what it already had. */
  connected: [details: { video: Video; earlier: ChatItem[] }];

  /** A video began broadcasting (or was, when its chat was joined): once per video. */
  live: [video: Video, details: LiveDetails];

  /** Its chat was joined before it began broadcasting (a waiting room, a premiere): `live` comes when it does. */
  waiting: [video: Video];

  /** The channel isn't broadcasting: it's looked at again in `retryIn` milliseconds. */
  offline: [details: { retryIn: number }];

  message: [message: ChatMessage];
  paid: [item: PaidItem];

  /** A message was deleted. */
  deleted: [messageId: string];

  /** Everything someone wrote was removed: a timeout or a ban (YouTube doesn't say which). */
  authorRemoved: [channelId: string];

  /** What's pinned, whoever pinned it; null once it isn't. */
  pinned: [pin: PinnedMessage | null];

  /** Whether the account may pin (only a channel's owner may), once a message's menu says, and when it changes. */
  pinning: [allowed: boolean];

  /** The stream ended (not a lost connection). */
  ended: [video: Video];

  /** The connection was lost, or is being replaced: it connects again in `retryIn` milliseconds. */
  reconnecting: [details: { reason: string; retryIn: number }];

  /** Every chat action, as youtubei.js parsed it, for what the other events leave out. */
  action: [action: unknown];

  /** YouTube's menus or dialogs weren't what was expected: what was there, for the next change to be read from a log. */
  unrecognized: [details: { what: string; outline: string }];

  error: [error: unknown];
};

// The youtubei.js LiveChat a connection writes and opens menus with.
interface WritingChat {
  sendMessage: (text: string) => Promise<any>;
  getItemMenu: (item: any) => Promise<{ items: () => MenuEntry[]; selectItem: (icon: string) => Promise<unknown> }>;
}

interface Connection {
  videoId: string;
  video: Video;
  chat: WritingChat;
  token: string;
  reading: Session;
  joined: boolean;

  // Whether the view asked for was chosen (see LiveChatOptions.view).
  viewChosen: boolean;
  timer: unknown;
}

const clamp = (value: number, minimum: number, maximum: number): number => {
  return Math.min(maximum, Math.max(minimum, value));
};

const isAccessDenied = (error: unknown): boolean => {
  const details = `${(error as Error)?.message ?? ''} ${typeof (error as any)?.info === 'string' ? (error as any).info : ''}`;
  return /status code (401|403)\b/.test(details) || /(members?[- ]only|channel(?:'s)? members?|membership|PERMISSION_DENIED)/i.test(details);
};

const isRestricted = (contents: any): boolean => {
  return contents.actions.some((action: any) => action?.type === 'LiveChatRestrictedParticipation' || action?.item?.type === 'LiveChatRestrictedParticipation');
};

const isChatItem = (event: unknown): event is ChatItem => {
  const type = (event as { type?: string } | null)?.type;
  return type === 'message' || type === 'paid';
};

/**
 * A YouTube live chat that keeps itself connected: it finds what a channel
 * is broadcasting and follows it stream after stream, reads its chat every
 * couple of seconds (switching to the signed-in session when only members
 * may read it), waits for a waiting room to go live, watches for the next
 * stream once one ends, and connects again when the connection fails.
 *
 * Signed in, it also writes, moderates and pins, through each message's own
 * menu, as the streamer would click it.
 *
 * @example
 * const youtube = await YouTube.create({ cookies });
 * const chat = youtube.liveChat({ channel: '@streamer' });
 * chat.on('message', (message) => console.log(`${message.author.name}: ${message.text}`));
 * chat.on('live', (video) => console.log(`${video.title} is live`));
 * chat.start();
 */
export class LiveChat extends Emitter<LiveChatEvents> {
  readonly #session: Session;
  readonly #readingSession: Session;
  readonly #signedIn: boolean;
  readonly #channel: string | null;
  readonly #videoId: string | null;
  readonly #view: ChatView;
  readonly #pollInterval: number;
  readonly #recheck: number;
  readonly #retryDelays: readonly number[];
  readonly #errorThreshold: number;
  readonly #now: () => number;
  readonly #timers: Timers;

  #running = false;
  #connection: Connection | null = null;
  #reconnectTimer: unknown = null;
  #livenessTimer: unknown = null;
  #errors = 0;
  #reconnects = 0;
  #announced: string[] = [];
  #endedVideos: string[] = [];

  // Recent chat items by message id, for their menus.
  #recent = new Map<string, unknown>();

  // What's pinned: its banner, its message, and the message's node (whose menu unpins it).
  #pinned: { videoId: string; bannerId: string | null; pin: PinnedMessage; item: unknown } | null = null;
  #canPin: boolean | null = null;
  #learningPinning = false;

  // The signed-in account's channel, learned from what it sends, and what it sent lately.
  #selfChannelId: string | null = null;
  #sent = new Map<string, number>();

  constructor(options: LiveChatOptions) {
    super();

    if (!options.channel && !options.videoId) {
      throw new Error('A LiveChat needs a channel to follow or a video to read.');
    }

    this.#session = options.session;
    this.#readingSession = options.readingSession ?? options.session;
    this.#signedIn = options.signedIn ?? false;
    this.#channel = options.videoId ? null : options.channel ?? null;
    this.#videoId = options.videoId ?? null;
    this.#view = options.view ?? 'all';
    this.#pollInterval = clamp(options.pollIntervalMilliseconds ?? POLL_INTERVAL_MILLISECONDS, POLL_INTERVAL_MINIMUM_MILLISECONDS, POLL_INTERVAL_MAXIMUM_MILLISECONDS);
    this.#recheck = Math.max(0, options.recheckMilliseconds ?? RECHECK_MILLISECONDS);
    this.#retryDelays = options.retryDelays?.length ? options.retryDelays : RETRY_DELAYS;
    this.#errorThreshold = Math.max(1, options.errorThreshold ?? ERROR_THRESHOLD);
    this.#now = options.now ?? (() => Date.now());
    this.#timers = options.timers ?? { setTimeout: (callback, milliseconds) => setTimeout(callback, milliseconds), clearTimeout: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>) };
  }

  /** The chat being read: its video, or null while not connected. */
  get video(): Video | null {
    return this.#connection?.video ?? null;
  }

  get videoId(): string | null {
    return this.#connection?.videoId ?? null;
  }

  get connected(): boolean {
    return this.#connection?.joined === true;
  }

  get running(): boolean {
    return this.#running;
  }

  /** The signed-in account's channel id, once something it sent came back. */
  get selfChannelId(): string | null {
    return this.#selfChannelId;
  }

  /** What's pinned in the chat, as its banner says. */
  get pinned(): PinnedMessage | null {
    return this.#pinned?.pin ?? null;
  }

  /** Whether the account may pin (only a channel's owner may); null until a message's menu said. */
  get canPin(): boolean | null {
    return this.#canPin;
  }

  /** Connect, and keep connected until {@link stop}. */
  start(): void {
    if (this.#running) {
      return;
    }

    this.#running = true;
    this.#errors = 0;
    this.#reconnects = 0;
    void this.#connect();
  }

  stop(): void {
    this.#running = false;
    this.#release();
    this.#pinned = null;

    if (this.#reconnectTimer) {
      this.#timers.clearTimeout(this.#reconnectTimer);
      this.#reconnectTimer = null;
    }
  }

  /** The current video, read again (its category or title may have changed). */
  async refreshVideo(): Promise<Video | null> {
    const connection = this.#connection;

    if (!connection) {
      return null;
    }

    const video = readVideo(await this.#session.getInfo(connection.videoId), connection.videoId);

    if (connection === this.#connection) {
      connection.video = video;
    }

    return video;
  }

  // Connecting

  async #connect(): Promise<void> {
    if (!this.#running) {
      return;
    }

    try {
      const videoId = this.#videoId ?? await findLiveVideo(this.#session, this.#channel as string);

      if (!this.#running) {
        return;
      }

      if (!videoId) {
        this.#release();
        this.#forgetPinned();
        this.emit('offline', { retryIn: this.#recheck });
        this.#schedule(this.#recheck);
        return;
      }

      await this.#open(videoId);
    } catch (error) {
      this.emit('error', error);
      this.#retry('it couldn\'t connect');
    }
  }

  async #open(videoId: string): Promise<void> {
    this.#release();

    // Another stream's pin isn't this one's.
    if (this.#pinned && this.#pinned.videoId !== videoId) {
      this.#forgetPinned();
    }

    const info = await this.#session.getInfo(videoId);
    const video = readVideo(info, videoId);

    if (!this.#running) {
      return;
    }

    // A past broadcast (a channel's /live can point to one for a while after
    // it ends): its chat is a replay, and there's nothing live to follow.
    if (!video.live && !video.upcoming) {
      this.#over(video);
      return;
    }

    let chat: WritingChat;

    try {
      chat = info.getLiveChat();
    } catch (error) {
      const members = video.membersOnly ? ' The stream is members-only: the signed-in account has to be a member of the channel.' : '';
      throw new Error(`Live chat isn't available for video ${videoId}: ${(error as Error)?.message}.${members}`, { cause: error });
    }

    const token = info.livechat?.continuation;

    if (typeof token !== 'string' || !token) {
      throw new Error(`Live chat isn't available for video ${videoId}: YouTube gave no way to read it.`);
    }

    const connection: Connection = {
      videoId,
      video,
      chat,
      token,

      // Only members (and the signed-in member) may read a members-only chat.
      reading: video.membersOnly ? this.#session : this.#readingSession,
      joined: false,
      viewChosen: this.#view === 'top',
      timer: null,
    };

    this.#connection = connection;
    this.#errors = 0;

    if (video.live) {
      this.#announce(video, { alreadyLive: true, startedAt: null });
    } else {
      this.emit('waiting', video);
      this.#watchLiveness(connection, this.#now());
    }

    void this.#poll(connection);
  }

  // Let go of the current connection, without telling anything.
  #release(): void {
    const connection = this.#connection;

    if (connection?.timer) {
      this.#timers.clearTimeout(connection.timer);
    }

    if (this.#livenessTimer) {
      this.#timers.clearTimeout(this.#livenessTimer);
      this.#livenessTimer = null;
    }

    this.#connection = null;
  }

  // Connect again in `delay` milliseconds, unless that's already coming.
  #schedule(delay: number): void {
    if (!this.#running || this.#reconnectTimer) {
      return;
    }

    this.#reconnectTimer = this.#timers.setTimeout(() => {
      this.#reconnectTimer = null;
      void this.#connect();
    }, delay);
  }

  // Start over after a failure, waiting longer with each in a row.
  #retry(reason: string): void {
    if (!this.#running || this.#reconnectTimer) {
      return;
    }

    const delay = this.#retryDelays[Math.min(this.#reconnects, this.#retryDelays.length - 1)] ?? RECHECK_MILLISECONDS;
    this.#reconnects += 1;
    this.#release();
    this.emit('reconnecting', { reason, retryIn: delay });
    this.#schedule(delay);
  }

  #announce(video: Video, details: LiveDetails): void {
    if (this.#announced.includes(video.id)) {
      return;
    }

    this.#announced = [...this.#announced, video.id].slice(-LIVE_VIDEOS_REMEMBERED);
    this.emit('live', video, details);
  }

  // A video whose chat is open before it's broadcasting: looked at again
  // until it is. Following a channel, it moves on to whatever the channel
  // points to instead (a waiting room can be held for a day, and another
  // stream may start meanwhile).
  #watchLiveness(connection: Connection, notLiveAt: number): void {
    this.#livenessTimer = this.#timers.setTimeout(async () => {
      this.#livenessTimer = null;

      if (connection !== this.#connection) {
        return;
      }

      try {
        if (this.#channel) {
          const videoId = await findLiveVideo(this.#session, this.#channel);

          if (connection !== this.#connection) {
            return;
          }

          if (videoId && videoId !== connection.videoId) {
            this.#release();
            this.emit('reconnecting', { reason: `the channel now broadcasts ${videoId}`, retryIn: 0 });
            this.#schedule(0);
            return;
          }
        }

        const video = readVideo(await this.#session.getInfo(connection.videoId), connection.videoId);

        if (connection !== this.#connection) {
          return;
        }

        connection.video = video;

        if (video.live) {
          // YouTube's start time, when it's after the last look saw it waiting.
          const trusted = video.startedAt !== null && video.startedAt >= notLiveAt && video.startedAt <= this.#now() + START_CLOCK_MARGIN_MILLISECONDS;
          this.#announce(video, { alreadyLive: false, startedAt: trusted ? video.startedAt : null });
          return;
        }

        this.#watchLiveness(connection, this.#now());
      } catch (error) {
        this.emit('error', error);

        if (connection === this.#connection) {
          this.#watchLiveness(connection, notLiveAt);
        }
      }
    }, this.#recheck);
  }

  // Reading

  async #poll(connection: Connection): Promise<void> {
    if (connection !== this.#connection) {
      return;
    }

    let contents: any;

    try {
      contents = await this.#read(connection);
    } catch (error) {
      if (connection !== this.#connection) {
        return;
      }

      this.emit('error', error);
      this.#errors += 1;

      if (this.#errors >= this.#errorThreshold) {
        this.#errors = 0;
        this.#retry(`${this.#errorThreshold} chat reads failed in a row`);
        return;
      }

      this.#next(connection);
      return;
    }

    if (connection !== this.#connection) {
      return;
    }

    // No chat to continue with: the stream is over.
    if (!contents || !Array.isArray(contents.actions)) {
      this.#ended(connection);
      return;
    }

    this.#errors = 0;
    this.#reconnects = 0;
    connection.token = contents.continuation?.token || connection.token;

    // Every message: YouTube's other view, from the first answer's selector.
    // What that view already had is what the chat had on joining.
    if (!connection.viewChosen) {
      connection.viewChosen = true;
      const allMessages = contents.header?.view_selector?.sub_menu_items?.at?.(1);

      if (typeof allMessages?.continuation === 'string' && allMessages.continuation && !allMessages.selected) {
        connection.token = allMessages.continuation;
        void this.#poll(connection);
        return;
      }
    }

    if (!connection.joined) {
      connection.joined = true;
      const earlier = contents.actions.map((action: unknown) => this.#take(action, { quiet: true })).filter(isChatItem);
      this.emit('connected', { video: connection.video, earlier });
    } else {
      for (const action of contents.actions) {
        if (connection !== this.#connection) {
          return;
        }

        this.emit('action', action);
        this.#take(action, { quiet: false });
      }
    }

    this.#next(connection);
  }

  #next(connection: Connection): void {
    if (connection !== this.#connection) {
      return;
    }

    connection.timer = this.#timers.setTimeout(() => {
      connection.timer = null;
      void this.#poll(connection);
    }, this.#pollInterval);
  }

  // One read of the chat. A chat only members may read is read as the
  // signed-in member from then on: YouTube says so with an error, an
  // answer without chat, or a restriction notice.
  async #read(connection: Connection): Promise<any> {
    let response: any;

    try {
      response = await connection.reading.actions.execute(CHAT_PATH, { continuation: connection.token, parse: true });
    } catch (error) {
      if (isAccessDenied(error) && this.#readAsMember(connection)) {
        return this.#read(connection);
      }

      throw error;
    }

    const contents = response?.continuation_contents;

    if ((!contents || !Array.isArray(contents.actions) || isRestricted(contents)) && this.#readAsMember(connection)) {
      return this.#read(connection);
    }

    return contents;
  }

  #readAsMember(connection: Connection): boolean {
    if (connection.reading === this.#session || !this.#signedIn) {
      return false;
    }

    connection.reading = this.#session;
    return true;
  }

  #ended(connection: Connection): void {
    this.#release();
    this.#over(connection.video);
  }

  // A stream is over: told once. Following a channel, the next one is
  // waited for (the channel is offline meanwhile); one video's chat is done.
  #over(video: Video): void {
    this.#forgetPinned();

    if (!this.#endedVideos.includes(video.id)) {
      this.#endedVideos = [...this.#endedVideos, video.id].slice(-LIVE_VIDEOS_REMEMBERED);
      this.emit('ended', video);
    } else if (this.#channel) {
      this.emit('offline', { retryIn: this.#recheck });
    }

    if (this.#channel) {
      this.#schedule(this.#recheck);
      return;
    }

    this.#running = false;
  }

  // What an action says: told (unless `quiet`, for what the chat already had), and remembered.
  #take(action: unknown, { quiet }: { quiet: boolean }): unknown {
    const event = readChatAction(action, { isSelf: (channelId, text) => this.#isSelf(channelId, text) });

    if (!event) {
      return null;
    }

    switch (event.type) {
      case 'message':
      case 'paid': {
        this.#remember(event.id, event.item);

        // What it sent, coming back, says who the account is.
        if (event.self && event.author.channelId && !this.#selfChannelId) {
          this.#selfChannelId = event.author.channelId;
        }

        if (!quiet) {
          if (event.type === 'message') {
            this.emit('message', event);
          } else {
            this.emit('paid', event);
          }
        }

        return event;
      }

      // Still remembered: who wrote it can be timed out from it after.
      case 'deleted': {
        if (!quiet) {
          this.emit('deleted', event.messageId);
        }

        return event;
      }

      case 'authorRemoved': {
        if (!quiet) {
          this.emit('authorRemoved', event.channelId);
        }

        return event;
      }

      case 'pinned': {
        this.#pinned = { videoId: this.#connection?.videoId ?? '', bannerId: event.bannerId, pin: event.pin, item: (action as any)?.banner?.contents ?? null };
        this.emit('pinned', event.pin);
        return event;
      }

      case 'unpinned': {
        if (this.#pinned && (!this.#pinned.bannerId || !event.bannerId || event.bannerId === this.#pinned.bannerId)) {
          this.#pinned = null;
          this.emit('pinned', null);
        }

        return event;
      }

      default: {
        return event;
      }
    }
  }

  #forgetPinned(): void {
    if (this.#pinned) {
      this.#pinned = null;
      this.emit('pinned', null);
    }
  }

  #remember(messageId: string, item: unknown): void {
    if (!messageId || !item) {
      return;
    }

    this.#recent.delete(messageId);
    this.#recent.set(messageId, item);

    if (this.#recent.size > RECENT_ITEMS) {
      this.#recent.delete(this.#recent.keys().next().value as string);
    }

    // Whether the account may pin, from the first message there is, so it's
    // known before anyone tries.
    if (this.#canPin === null && this.#signedIn && !this.#learningPinning) {
      this.#learningPinning = true;

      void this.#learnPinning().finally(() => {
        this.#learningPinning = false;
      });
    }
  }

  // Whether the account wrote it: its channel, once known; before that, an
  // echo of what it sent lately, by its words. Either way, those words are
  // matched once only, so someone else writing the same isn't taken for it.
  #isSelf(channelId: string, text: string): boolean {
    const sentAt = this.#sent.get(text);

    if (this.#selfChannelId && channelId) {
      if (channelId !== this.#selfChannelId) {
        return false;
      }

      this.#sent.delete(text);
      return true;
    }

    if (sentAt === undefined) {
      return false;
    }

    this.#sent.delete(text);
    return this.#now() - sentAt <= SELF_ECHO_MILLISECONDS;
  }

  // Writing

  /** Write in chat as the signed-in account. */
  async sendMessage(text: string): Promise<ChatResult<{ messageId: string | null }>> {
    const connection = this.#connection;

    if (!this.#signedIn) {
      return { ok: false, reason: 'not-signed-in' };
    }

    if (!connection) {
      return { ok: false, reason: 'offline' };
    }

    const time = this.#now();

    for (const [sent, at] of this.#sent) {
      if (time - at > SELF_ECHO_MILLISECONDS) {
        this.#sent.delete(sent);
      }
    }

    this.#sent.set(text, time);
    let actions: any;

    try {
      actions = await connection.chat.sendMessage(text);
    } catch (error) {
      this.emit('error', error);
      return { ok: false, reason: 'failed' };
    }

    const echoed = (Array.isArray(actions) ? actions : []).find((action: any) => action?.item?.id)?.item ?? null;

    if (echoed?.author?.id && echoed.author.id !== 'N/A' && !this.#selfChannelId) {
      this.#selfChannelId = echoed.author.id;
    }

    if (echoed?.id) {
      this.#remember(echoed.id, echoed);
    }

    return { ok: true, messageId: echoed?.id ?? null };
  }

  // Menus

  /**
   * A message's menu option, as the account gets it. A menu with "remove"
   * is a moderator's: one without an option the account should have says
   * `missing`; without even that, it doesn't moderate here.
   */
  async #findInMenu(item: unknown, { icons, words = null, avoid = null, what, missing = 'unsupported' }: {
    icons: readonly string[];
    words?: RegExp | null;
    avoid?: RegExp | null;
    what: string;
    missing?: ChatFailure;
  }): Promise<{ ok: false; reason: ChatFailure } | { ok: true; menu: Awaited<ReturnType<WritingChat['getItemMenu']>>; icon: string; entry: MenuEntry | undefined }> {
    const connection = this.#connection;

    if (!connection) {
      return { ok: false, reason: 'offline' };
    }

    let menu: Awaited<ReturnType<WritingChat['getItemMenu']>>;

    try {
      menu = await connection.chat.getItemMenu(item);
    } catch (error) {
      this.emit('error', error);
      return { ok: false, reason: 'failed' };
    }

    const entries = menu.items().filter(Boolean);
    const offered = menuIcons(entries);
    const moderates = offered.includes('DELETE');

    if (moderates) {
      const allowed = Boolean(findOption(entries, { icons: PIN_ICONS, words: PIN_WORDS, avoid: UNPIN_WORDS }));

      if (allowed !== this.#canPin) {
        this.#canPin = allowed;
        this.emit('pinning', allowed);
      }
    }

    const icon = findOption(entries, { icons, words, avoid });

    if (!icon) {
      this.emit('unrecognized', { what: `the "${what}" option in a message's menu`, outline: offered.join(', ') || 'nothing' });
      return { ok: false, reason: moderates ? missing : 'missing-permission' };
    }

    return { ok: true, menu, icon, entry: entries.find((candidate) => candidate.icon_type === icon) };
  }

  async #learnPinning(): Promise<void> {
    const item = [...this.#recent.values()].at(-1);

    if (item) {
      await this.#findInMenu(item, { icons: PIN_ICONS, words: PIN_WORDS, avoid: UNPIN_WORDS, what: 'pin', missing: 'owner-only' });
    }
  }

  // Choose an option in a message's menu. One that opens a dialog says so
  // (`dialog`), with the option, when `dialogs`.
  async #choose(item: unknown, options: { icons: readonly string[]; words?: RegExp | null; avoid?: RegExp | null; what: string; missing?: ChatFailure; dialogs?: boolean }): Promise<ChatResult | { ok: false; reason: 'dialog'; entry: MenuEntry | undefined }> {
    const found = await this.#findInMenu(item, options);

    if (!found.ok) {
      return found;
    }

    if (opensDialog(found.entry)) {
      if (options.dialogs) {
        return { ok: false, reason: 'dialog', entry: found.entry };
      }

      this.emit('unrecognized', { what: `the dialog "${options.what}" opens`, outline: outline(found.entry?.endpoint?.payload) });
      return { ok: false, reason: 'unsupported' };
    }

    try {
      await found.menu.selectItem(found.icon);
    } catch (error) {
      this.emit('error', error);
      return { ok: false, reason: 'failed' };
    }

    return { ok: true };
  }

  // A timeout or a ban through YouTube's dialog: the moderation calls in the
  // option's data (or else in the menu, read again raw); for a timeout, the
  // length closest to `seconds` (or the shortest), for a ban the confirm.
  async #throughDialog(item: any, entry: MenuEntry | undefined, kind: ModerationKind, seconds: number | null, { shortest = false } = {}): Promise<ChatResult<{ seconds?: number }>> {
    const endpoint = entry?.endpoint;
    let raw: unknown = [endpoint?.payload, ...(endpoint?.commands ?? []).map((command: any) => command?.payload)];
    let calls = findModerationCalls(raw);

    if (calls.length === 0 && item?.menu_endpoint?.payload) {
      try {
        const path = `/${String(item.menu_endpoint.metadata?.api_url ?? CONTEXT_MENU_PATH).replace(/^\//, '')}`;
        const response = await this.#session.actions.execute(path, { ...item.menu_endpoint.payload });
        raw = findMenuOption(response?.data, MODERATION_ICONS[kind]) ?? response?.data;
        calls = findModerationCalls(raw);
      } catch (error) {
        this.emit('error', error);
      }
    }

    const call = shortest ? shortestCall(calls) : chooseCall(calls, kind === 'timeout' ? seconds : null);

    if (!call) {
      this.emit('unrecognized', { what: `the ${kind} in YouTube's dialog`, outline: outline(raw) });
      return { ok: false, reason: 'unsupported' };
    }

    try {
      await this.#session.actions.execute(call.path, { params: call.params });
    } catch (error) {
      this.emit('error', error);
      return { ok: false, reason: 'failed' };
    }

    return kind === 'timeout' && call.seconds !== null ? { ok: true, seconds: call.seconds } : { ok: true };
  }

  #item(messageId: string): ChatResult<{ item: unknown }> {
    if (!this.#signedIn) {
      return { ok: false, reason: 'not-signed-in' };
    }

    if (!this.#connection) {
      return { ok: false, reason: 'offline' };
    }

    const item = this.#recent.get(messageId);
    return item ? { ok: true, item } : { ok: false, reason: 'message-gone' };
  }

  // Moderating

  /**
   * Delete a message, or time out or ban who wrote it, through the message's
   * own menu: the account must moderate the channel. A timeout is the length
   * YouTube offers closest to `seconds` (said back), five minutes without one.
   */
  async moderate(messageId: string, kind: ModerationKind, { seconds = null }: { seconds?: number | null } = {}): Promise<ChatResult<{ seconds?: number }>> {
    const found = this.#item(messageId);

    if (!found.ok) {
      return found;
    }

    const result = await this.#choose(found.item, { icons: MODERATION_ICONS[kind], what: kind, dialogs: true });

    if (!result.ok && result.reason === 'dialog') {
      return this.#throughDialog(found.item, (result as { entry: MenuEntry | undefined }).entry, kind, seconds);
    }

    return result as ChatResult;
  }

  /**
   * End a timeout as early as YouTube allows: it has no way to lift one, so
   * this gives a new one of the shortest length offered (ten seconds),
   * through one of their messages.
   */
  async shortenTimeout(messageId: string): Promise<ChatResult<{ seconds?: number }>> {
    const found = this.#item(messageId);

    if (!found.ok) {
      return found;
    }

    const option = await this.#findInMenu(found.item, { icons: MODERATION_ICONS.timeout, what: 'timeout' });

    if (!option.ok) {
      return option;
    }

    // Only the dialog offers lengths.
    if (!opensDialog(option.entry)) {
      this.emit('unrecognized', { what: 'the lengths of a timeout', outline: 'the timeout option offers none' });
      return { ok: false, reason: 'unsupported' };
    }

    return this.#throughDialog(found.item, option.entry, 'timeout', null, { shortest: true });
  }

  // Pinning

  /** Pin a message at the top of the chat, from its menu. Only a channel's owner may. */
  async pin(messageId: string): Promise<ChatResult> {
    const found = this.#item(messageId);

    if (!found.ok) {
      return found;
    }

    return this.#choose(found.item, { icons: PIN_ICONS, words: PIN_WORDS, avoid: UNPIN_WORDS, what: 'pin', missing: 'owner-only' }) as Promise<ChatResult>;
  }

  /** Unpin what's pinned, from its banner's menu. */
  async unpin(): Promise<ChatResult> {
    if (!this.#signedIn) {
      return { ok: false, reason: 'not-signed-in' };
    }

    if (!this.#connection) {
      return { ok: false, reason: 'offline' };
    }

    if (!this.#pinned?.item) {
      return { ok: false, reason: 'not-pinned' };
    }

    return this.#choose(this.#pinned.item, { icons: UNPIN_ICONS, words: UNPIN_WORDS, what: 'unpin', missing: 'owner-only' }) as Promise<ChatResult>;
  }

  /** Write a message and pin it. Not without the owner's "pin": it would sit there unpinned. */
  async sendAndPin(text: string): Promise<ChatResult<{ messageId: string }>> {
    if (!this.#signedIn) {
      return { ok: false, reason: 'not-signed-in' };
    }

    if (!this.#connection) {
      return { ok: false, reason: 'offline' };
    }

    if (this.#canPin === null) {
      await this.#learnPinning();
    }

    if (this.#canPin === false) {
      return { ok: false, reason: 'owner-only' };
    }

    const sent = await this.sendMessage(text);

    if (!sent.ok) {
      return sent;
    }

    if (!sent.messageId) {
      return { ok: false, reason: 'failed' };
    }

    const pinned = await this.pin(sent.messageId);
    return pinned.ok ? { ok: true, messageId: sent.messageId } : pinned;
  }
}

export default LiveChat;
