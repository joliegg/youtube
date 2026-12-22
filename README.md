[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

# YouTube

Tools to read, write and moderate YouTube's live chat: a live chat that keeps itself connected, follows a channel from stream to stream and reads quickly; readers for messages, Super Chats, stickers, memberships and Gifts; moderation and pinning through YouTube's own menus; and what a video says it is.

YouTube's official API can't read live chat at this pace (its daily quota wouldn't last a stream), so this goes through YouTube's internal API with [youtubei.js](https://github.com/LuanRT/YouTube.js), its only dependency. What it hands out is its own: the library's types, never youtubei.js's nodes (each chat item keeps its node as `item`, for whatever the types leave out).

Made for [Bun](https://bun.sh), which loads the TypeScript source directly. It also runs on Node 22.4 or newer, from the build in `dist`.

## Installation

```bash
bun add @joliegg/youtube
```

## Live chat

```ts
import { YouTube } from '@joliegg/youtube';

// Signed in with a browser's cookies to write and moderate; anonymous without them.
const youtube = await YouTube.create({ cookies });

const chat = youtube.liveChat({ channel: '@streamer' });

chat.on('message', (message) => console.log(`${message.author.name}: ${message.text}`));
chat.on('paid', (item) => console.log(`${item.author.name} sent ${item.amountText || item.headline}`));
chat.on('live', (video, { alreadyLive }) => console.log(`${video.title} is live${alreadyLive ? '' : ' now'}`));
chat.on('ended', (video) => console.log(`${video.title} ended`));
chat.on('reconnecting', ({ reason, retryIn }) => console.warn(`Reconnecting in ${retryIn} ms: ${reason}`));

chat.start();
```

Following a channel, it finds what the channel is broadcasting (its Live tab first: a channel's /live address names one video, and not always the one broadcasting), joins its chat, and once the stream ends waits for the next one. A waiting room or a premiere is joined before it begins: `waiting` comes first, then `live` when it starts broadcasting, once per video. Given a `videoId` instead, it reads that video's chat until its stream ends.

It reads chat every two seconds (`pollIntervalMilliseconds`; YouTube's own pacing is ten), with an anonymous session when it has one, keeping the reads off the account: a chat only members may read is read as the signed-in member. A few failed reads in a row are waited out; more start a new connection, waiting longer each time (`RETRY_DELAYS`), and it never gives up. It reads every message: YouTube's own default view, "Top chat", leaves out what it takes for spam, and `view: 'top'` reads that instead.

`connected` says what the chat already had when it was joined; `deleted`, `authorRemoved` (a timeout or a ban: YouTube doesn't say which) and `pinned` follow the rest. `action` hands over every chat action as youtubei.js parsed it.

### Writing, moderating and pinning

```ts
const sent = await chat.sendMessage('¡Hola, chat!');

// What the streamer would click in a message's menu: the account must moderate the channel.
await chat.moderate(messageId, 'delete');
const timeout = await chat.moderate(messageId, 'timeout', { seconds: 600 }); // YouTube's closest length
await chat.moderate(messageId, 'ban');
await chat.shortenTimeout(messageId); // YouTube can't lift a timeout: the shortest instead

// Only a channel's owner may pin.
if (chat.canPin) {
  await chat.sendAndPin('📌 ¡Reglas del chat en el panel!');
}
```

Each answers `{ ok: true }` or `{ ok: false, reason }`, with reasons such as `not-signed-in`, `missing-permission`, `owner-only`, `message-gone` and `unsupported`. YouTube's menus are its own, unversioned and in the account's language, so options are found by their icons and then their words, and a timeout's dialog (which youtubei.js can't click) is read for its lengths. When YouTube's menus aren't what was expected, `unrecognized` says what was there (its keys and words, never its params), so the next change can be read from a log.

A message the account wrote comes back with `self: true`, recognized by its channel once known and, before then, by its words.

## Readers

`readChatAction` reads one of youtubei.js's chat actions as a `ChatMessage`, a `PaidItem`, a deletion, a removal or a pin. A `PaidItem` (`superchat`, `supersticker`, `member`, `giftmember`, `gift`) has its amount and ISO currency read from YouTube's text (`parsePurchaseAmount`), its Super Chat tier from its colour (`superChatTier`), a milestone's months, how many memberships were given, and a Gift's name and price in Jewels (`giftJewels`, from the gift picker). Authors come with their badges (owner, moderator, member, verified), their name without a handle's "@", and an avatar big enough for a stream (`imageAt` asks YouTube's image servers for any size); emotes come with their place in the text.

## Videos

```ts
const videoId = await youtube.findLiveVideo('@streamer');
const video = await youtube.video(videoId); // live, upcoming, membersOnly, category, game, startedAt…
const transcript = await youtube.transcript(videoId);
```

A finished stream's video has its `storyboard`: `frameTimes`, `chooseFrames`, `frameSource` and `sheetUrl` say when each preview frame was taken and where it is in the storyboard's sheets.

## Sessions and cookies

`YouTube.create({ cookies })` checks the cookies first and throws a `CookieError` naming what's wrong: cut short when copied (`truncated`), a character no header may carry, none of the cookies that sign a session in, or no `SAPISID` (which signs requests: reading would work and every message sent would fail). Copy them from Chrome's DevTools: the Network tab, right-click a youtube.com request, Copy > Copy as cURL, and take the `-b` value. `checkCookies`, `checkChannel`, `isVideoId` and `isHandle` check values without a session.

youtubei.js reports every chat node it doesn't know, at length, again and again; `YouTube.create` quiets that (`quietParserLogs`), keeping what still tells: a node it couldn't read, told once, then counted.

## Development

```bash
bun install
bun test           # the tests, with YouTube's raw data parsed by youtubei.js
bun run build      # lint, type-check, test, then build dist
bun run docs       # the API documentation, in docs
```

The code follows the house style shared by every Aegis Framework project, [`@aegis-framework/eslint-config`](https://github.com/AegisFramework/eslint-config); `bunx eslint --fix` applies almost all of it.
