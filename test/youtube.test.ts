import { describe, expect, mock, test } from 'bun:test';

import { LiveChat, YouTube } from '../src/index.js';
import { fakeYouTube, videoInfo } from './helpers/fakeYouTube.js';

describe('YouTube', () => {
  const youtube = () => {
    const fake = fakeYouTube({
      live: () => 'video-1',
      info: (id) => ({
        ...videoInfo({ id }),
        getTranscript: mock(async () => ({
          transcript: {
            content: {
              body: {
                initial_segments: [
                  { start_ms: '1500', snippet: { toString: () => ' ¡Hola, chat! ' } },
                  { start_ms: '62000', snippet: { toString: () => '' } },
                  { start_ms: '64000', snippet: { toString: () => 'Vamos a empezar' } },
                ],
              },
            },
          },
        })),
      }),
      chat: () => ({}),
    });

    return { fake, client: new YouTube(fake.signedIn, { signedIn: true, readingSession: fake.anonymous }) };
  };

  test('what a channel broadcasts, and what a video says it is', async () => {
    const { client } = youtube();
    expect(client.signedIn).toBe(true);
    expect(await client.findLiveVideo('@streamer')).toBe('video-1');
    expect(await client.video('video-1')).toMatchObject({ id: 'video-1', live: true, category: 'Gaming', game: 'Minecraft' });
  });

  test('a video\'s transcript, by the second, without empty lines; none when YouTube has none', async () => {
    const { client, fake } = youtube();
    expect(await client.transcript('video-1')).toEqual([{ seconds: 1, text: '¡Hola, chat!' }, { seconds: 64, text: 'Vamos a empezar' }]);

    fake.signedIn.getInfo = async () => ({ getTranscript: async () => { throw new Error('Transcript panel not found'); } });
    expect(await client.transcript('video-1')).toBeNull();
  });

  test('a live chat with its sessions: public chats read anonymously, the rest as the account', () => {
    const { client } = youtube();
    const chat = client.liveChat({ channel: '@streamer' });
    expect(chat).toBeInstanceOf(LiveChat);
    expect(() => client.liveChat({})).toThrow('A LiveChat needs a channel to follow or a video to read.');
    expect(new YouTube(youtube().fake.anonymous).signedIn).toBe(false);
  });
});
