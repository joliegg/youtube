import type { Session } from '../../src/index.js';

/** Timers that only run when told to. */
export const manualTimers = () => {
  let next = 0;
  const waiting = new Map<number, { callback: () => void; milliseconds: number }>();

  return {
    setTimeout: (callback: () => void, milliseconds: number): unknown => {
      next += 1;
      waiting.set(next, { callback, milliseconds });
      return next;
    },
    clearTimeout: (timer: unknown): void => {
      waiting.delete(timer as number);
    },

    /** How long each waiting timer waits. */
    waiting: (): number[] => [...waiting.values()].map((timer) => timer.milliseconds),

    /** Run the timers waiting `milliseconds` (every one, without it), then let what they started settle. */
    async run(milliseconds?: number): Promise<void> {
      for (const [id, timer] of [...waiting]) {
        if (milliseconds === undefined || timer.milliseconds === milliseconds) {
          waiting.delete(id);
          timer.callback();
        }
      }

      await settled();
    },
  };
};

/** Let promises and their callbacks run. */
export const settled = async (): Promise<void> => {
  for (let round = 0; round < 10; round += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

export interface MenuFixture {
  items: Array<{ icon_type?: string; text?: unknown; endpoint?: unknown }>;
  selected?: string[];
}

/** The youtubei.js LiveChat a connection writes and opens menus with. */
export const fakeWritingChat = ({ menu = { items: [] } as MenuFixture, send = (_text: string): any => [] as unknown[] }: { menu?: MenuFixture; send?: (text: string) => any } = {}) => {
  const sent: string[] = [];
  const selected: string[] = [];
  const menus: unknown[] = [];

  return {
    sent,
    selected,
    menus,
    menu,
    chat: {
      sendMessage: async (text: string) => {
        sent.push(text);
        return send(text);
      },
      getItemMenu: async (item: unknown) => {
        menus.push(item);

        return {
          items: () => menu.items,
          selectItem: async (icon: string) => {
            selected.push(icon);
          },
        };
      },
    },
  };
};

export interface VideoFixture {
  id: string;
  live?: boolean;
  upcoming?: boolean;
  membersOnly?: boolean;
  startedAt?: number;
  continuation?: string | null;
  chat?: unknown;
}

/** youtubei.js's VideoInfo, as much of it as the library reads. */
export const videoInfo = ({ id, live = true, upcoming = false, membersOnly = false, startedAt, continuation = 'first-token', chat }: VideoFixture) => {
  return {
    basic_info: {
      id,
      title: `Stream ${id}`,
      channel_id: 'UCstreamer000000000000aa',
      author: 'Streamer',
      is_live: live,
      is_upcoming: upcoming,
      start_timestamp: startedAt === undefined ? undefined : new Date(startedAt),
      category: 'Gaming',
      thumbnail: [{ url: 'https://i.ytimg.com/vi/small.jpg', width: 120 }, { url: 'https://i.ytimg.com/vi/large.jpg', width: 1280 }],
      duration: 0,
    },
    primary_info: { badges: membersOnly ? [{ style: 'BADGE_STYLE_TYPE_MEMBERS_ONLY' }] : [] },
    game_info: { title: { toString: () => 'Minecraft' } },
    livechat: continuation ? { continuation } : undefined,
    getLiveChat: () => {
      if (!chat) {
        throw new Error('Live Chat is not available');
      }

      return chat;
    },
  };
};

export interface Call {
  path: string;
  payload?: Record<string, unknown>;
  session: string;
}

/**
 * youtubei.js sessions, played by the test: `live` says what the channel
 * broadcasts (/live), `info` each video's info, `chat` answers each read of
 * the chat (and throws to fail one), `execute` anything else.
 */
export const fakeYouTube = ({ live = () => null as string | null, info, chat, execute }: {
  live?: () => string | null;
  info: (videoId: string) => any;
  chat: (payload: Record<string, unknown>, session: string) => any;
  execute?: (path: string, payload: Record<string, unknown>) => any;
}) => {
  const calls: Call[] = [];

  const session = (name: string): Session => ({
    actions: {
      execute: async (path, payload = {}) => {
        calls.push({ path, payload, session: name });

        if (path === '/live_chat/get_live_chat') {
          return chat(payload, name);
        }

        if (path === '/browse') {
          return { data: {} };
        }

        return execute?.(path, payload) ?? {};
      },
    },
    resolveURL: async (url) => {
      calls.push({ path: url, session: name });

      if (url.endsWith('/streams')) {
        return { payload: {} };
      }

      const videoId = live();
      return { payload: videoId ? { videoId } : { browseId: 'UCstreamer000000000000aa' } };
    },
    getInfo: async (videoId) => {
      calls.push({ path: `info:${videoId}`, session: name });
      return info(videoId);
    },
  });

  return { signedIn: session('signed-in'), anonymous: session('anonymous'), calls };
};
