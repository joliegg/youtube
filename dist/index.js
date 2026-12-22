// src/identifiers.ts
var VIDEO_ID_PATTERN = /^[\w-]{11}$/;
var CHANNEL_ID_PATTERN = /^UC[\w-]{22}$/;
var HANDLE_PATTERN = /^@[\p{L}\p{N}_.-]{3,30}$/u;
var SESSION_COOKIE_NAMES = Object.freeze([
  "SID",
  "HSID",
  "SSID",
  "APISID",
  "SAPISID",
  "LOGIN_INFO",
  "__Secure-1PSID",
  "__Secure-3PSID"
]);
var SIGNING_COOKIE_NAME = "SAPISID";
var PRINTABLE_ASCII = /^[\x20-\x7E]*$/;
var TRUNCATION_MARKER = "…";
var isVideoId = (value) => {
  return typeof value === "string" && VIDEO_ID_PATTERN.test(value);
};
var isChannelId = (value) => {
  return typeof value === "string" && CHANNEL_ID_PATTERN.test(value);
};
var isHandle = (value) => {
  return typeof value === "string" && HANDLE_PATTERN.test(value);
};
var checkChannel = (channel) => {
  if (!channel) {
    return "empty";
  }
  if (channel.startsWith("UC")) {
    return isChannelId(channel) ? null : "channel-id-length";
  }
  return isHandle(channel) ? null : "not-a-channel";
};
var channelPath = (channel) => {
  return channel.startsWith("@") ? channel : `channel/${channel}`;
};
var cookieNames = (cookies) => {
  return cookies.split(";").map((pair) => pair.split("=")[0]?.trim() ?? "").filter(Boolean);
};
var checkCookies = (cookies) => {
  if (cookies.includes(TRUNCATION_MARKER)) {
    return { ok: false, problem: "truncated" };
  }
  if (!PRINTABLE_ASCII.test(cookies)) {
    const offset = [...cookies].findIndex((character) => !PRINTABLE_ASCII.test(character));
    return { ok: false, problem: "not-ascii", offset };
  }
  const names = cookieNames(cookies);
  if (!SESSION_COOKIE_NAMES.some((name) => names.includes(name))) {
    return { ok: false, problem: "no-session" };
  }
  if (!names.includes(SIGNING_COOKIE_NAME)) {
    return { ok: false, problem: "no-signing-cookie" };
  }
  return { ok: true, names };
};

// src/channel.ts
var LIVE_BADGE_STYLE = "THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE";
var hasLiveBadge = (node) => {
  if (Array.isArray(node)) {
    return node.some(hasLiveBadge);
  }
  if (!node || typeof node !== "object") {
    return false;
  }
  if (node.thumbnailBadgeViewModel?.badgeStyle === LIVE_BADGE_STYLE) {
    return true;
  }
  return Object.values(node).some(hasLiveBadge);
};
var findLiveLockup = (node) => {
  if (Array.isArray(node)) {
    for (const child of node) {
      const videoId = findLiveLockup(child);
      if (videoId) {
        return videoId;
      }
    }
    return null;
  }
  if (!node || typeof node !== "object") {
    return null;
  }
  const lockup = node.lockupViewModel;
  if (typeof lockup?.contentId === "string" && lockup.contentId && hasLiveBadge(lockup.contentImage)) {
    return lockup.contentId;
  }
  return findLiveLockup(Object.values(node));
};
var findOnLiveTab = async (session, path) => {
  const endpoint = await session.resolveURL(`https://www.youtube.com/${path}/streams`);
  const browseId = endpoint?.payload?.browseId;
  if (!browseId) {
    return null;
  }
  const response = await session.actions.execute("/browse", { browseId, params: endpoint.payload.params });
  return findLiveLockup(response?.data);
};
var findLiveVideo = async (session, channel) => {
  const path = channelPath(channel);
  try {
    const broadcasting = await findOnLiveTab(session, path);
    if (broadcasting) {
      return broadcasting;
    }
  } catch {}
  let endpoint;
  try {
    endpoint = await session.resolveURL(`https://www.youtube.com/${path}/live`);
  } catch (error) {
    throw new Error(`Couldn't look up what "${channel}" is broadcasting: ${error?.message}. A channel id is "UC" and 22 characters, and a handle starts with "@".`, { cause: error });
  }
  const videoId = endpoint?.payload?.videoId;
  return typeof videoId === "string" && videoId ? videoId : null;
};

// src/gifts.ts
var PICKER = [
  ["Saxophone", "saxophone", 250],
  ["PEPERO Heart attack", "pepero_heart_attack", 311],
  ["Aura farming", "aura_farming", 2500],
  ["Gold coin", "gold_coin_v2_320x320", 10],
  ["?", "question_mark", 200],
  ["Hiding", "hiding", 10],
  ["Gaming capybara", "gaming_capybara", 20],
  ["Garlic", "garlic", 20],
  ["Glass rose", "glass_rose", 100],
  ["Star", "silver_star_v2_320x320", 2],
  ["Soccerball", "soccerball", 20],
  ["KO", "ko", 200],
  ["Jammin", "cat_jammin", 200],
  ["Party hat", "party_hat_320x320", 20],
  ["Fox on donut", "fox_donut", 60],
  ["Treat", "treat", 5],
  ["GGEZ", "ggez", 20],
  ["Press F", "press_f", 10],
  ["Goooool!", "goooool", 80],
  ["Clock it", "clock_it", 80],
  ["100", "one_hundred_v2_320x320", 2],
  ["Sparkles", "sparkles_v2_320x320", 2],
  ["W", "w_key", 10],
  ["Chili", "chili_v2_320x320", 6],
  ["X1", "x1", 6],
  ["PEPERO Heart eyes", "pepero_heart_eyes", 20],
  ["PEPERO Yummy!", "pepero_yummy", 20],
  ["Picante", "picante", 60],
  ["Six seven", "six_seven", 67],
  ["PEPERO Look at me", "pepero_look_at_me", 111],
  ["PEPERO So sweet", "pepero_so_sweet", 111],
  ["PEPERO That's nuts", "pepero_thats_nuts", 111],
  ["Tacos", "tacos", 180],
  ["Laughing disco", "lol", 250],
  ["Rock on", "rock_on", 250],
  ["Sad chihuahua", "sad_chihuahua", 250],
  ["MVP", "mvp_crown", 250],
  ["Clapping seal", "seal_of_approval", 250],
  ["GG gravestone", "gg_gravestone", 250],
  ["Girl power", "girl_power", 300],
  ["PEPERO Boop", "pepero_boop", 311],
  ["Finger heart", "finger_heart", 350],
  ["Caramelo napping", "caramelo_napping", 380],
  ["Fortune cookie", "fortune_cookie", 380],
  ["Blowfish", "blowfish", 450],
  ["Power potion", "power_potion", 500],
  ["Controller", "controller", 500],
  ["Shopping cart", "shopping_cart", 550],
  ["Mic drop", "mic_drop", 600],
  ["Latte", "latte", 600],
  ["Mystery gift", "surprise", 650],
  ["Squirrel cup", "squirrel_cup", 750],
  ["Let em cook", "let_em_cook", 750],
  ["GG keys", "gg_keys", 800],
  ["Husky", "husky", 800],
  ["Flex", "flex", 900],
  ["Ramen bowl", "ramen_bowl", 900],
  ["Corgi", "corgi", 1000],
  ["Gamer ghost", "gamer_ghost", 1000],
  ["Best Boos", "best_boos", 1000],
  ["W pinata", "w_pinata", 1000],
  ["Goat trophy", "goat_trophy", 1000],
  ["Trophy cake", "its_cake", 1000],
  ["Air travel", "air_travel", 1000],
  ["Witch cat", "witch_cat", 1000],
  ["Guitar", "get_loud", 1000],
  ["Loot box", "loot_box", 1000],
  ["Bubble heart", "heart_you", 1500],
  ["Tube dancer", "tube_dancer", 1500],
  ["Spill the tea", "spill_the_tea", 1600],
  ["Skull dance", "skull_dance", 2500],
  ["Headphones", "headphones", 3600],
  ["Hound", "hound", 3800],
  ["Mage", "mage", 4200],
  ["Falling leaves", "falling_leaves", 5000],
  ["Biscuit tin", "biscuit_tin", 5000],
  ["Sushi", "sushi", 5500],
  ["Hot pot", "hotpot", 6800],
  ["Hooray", "big_high_five", 7000],
  ["Rock star", "guitar", 7800],
  ["Sports car", "sports_car", 9500],
  ["Super GG", "super_gg", 1e4],
  ["Trifle smash", "trifle_smash", 1e4],
  ["Limo", "limo", 1e4],
  ["Matsuri", "matsuri", 12000],
  ["Ball party", "ball_party", 12000],
  ["Seal splash", "clapping_seal", 12000],
  ["Gamer corgi", "gamer_corgi", 15000],
  ["Tokyo Night", "tokyo_night", 15000],
  ["Night market", "night_market", 15500],
  ["Idol Life", "idol_life", 17000],
  ["Victory spin", "trophy_cake", 17000],
  ["Castle", "castle", 18000],
  ["Happy Birthday", "happy_birthday_jp", 20000],
  ["Racing game", "racing_game", 20000],
  ["Seaside", "seaside", 22500],
  ["Disco party", "disco_ball", 39500]
];
var OTHER_REGIONS = [
  ["888", 888],
  ["Sorena", 2],
  ["Yay", 2],
  ["Bow", 3],
  [":D", 5],
  ["GG", 5],
  ["X_X", 5],
  ["Shocked", 6],
  ["Thankful", 7],
  ["Heart", 10],
  ["Orange", 10],
  ["Donut", 30],
  ["GG hamster", 77],
  ["Tea money", 90],
  ["Matsuri Fan", 100],
  ["Ramen", 100],
  ["GG flame", 120],
  ["Numaru", 120],
  ["There there", 120],
  ["Waiting", 120],
  ["Kami", 150],
  ["Groundbreaking", 200],
  ["Cream soda", 250],
  ["Fired up", 250],
  ["Shaved ice", 250],
  ["Hand heart", 300],
  ["Tanghulu", 300],
  ["Cheers", 320],
  ["Konkon", 320],
  ["Precious", 320],
  ["This is the best!", 320],
  ["wwwww", 320],
  ["Bear ears", 380],
  ["Bunny ears", 380],
  ["GG Planet", 380],
  ["NF!", 380],
  ["Onigiri", 380],
  ["Takoyaki", 380],
  ["Good work", 400],
  ["Nice", 400],
  ["Bear bread", 500],
  ["Congratulations", 500],
  ["Have some takoyaki", 500],
  ["Kawaii crepe", 500],
  ["Pudding cat", 500],
  ["Wotagei (Blue)", 500],
  ["Wotagei (Cyan)", 500],
  ["Wotagei (Green)", 500],
  ["Wotagei (Light Green)", 500],
  ["Wotagei (Light Pink)", 500],
  ["Wotagei (Orange)", 500],
  ["Wotagei (Pink)", 500],
  ["Wotagei (Purple)", 500],
  ["Wotagei (Red)", 500],
  ["Wotagei (White)", 500],
  ["Wotagei (Yellow)", 500],
  ["Cheek heart", 550],
  ["Crying hamster", 600],
  ["Cat ears", 800],
  ["Fireworks", 1000],
  ["No way!", 1000],
  ["Party pigeon", 1000],
  ["Good job", 1200],
  ["Game trophy", 1500],
  ["Shimaenaga", 1500],
  ["Finger Heart Please", 2000],
  ["Maneki neko", 2000],
  ["Flower crown", 3000],
  ["Celebrate", 3990],
  ["Royal crown", 3990]
];
var BY_ARTWORK = new Map(PICKER.map(([, artwork, jewels]) => [artwork, jewels]));
var normalizeGiftName = (name) => {
  return typeof name === "string" ? name.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase() : "";
};
var giftArtworkName = (url) => {
  if (typeof url !== "string" || !url.includes("/pdg/gift/")) {
    return "";
  }
  const file = url.split("/").pop() ?? "";
  return (file.split("=")[0] ?? "").replace(/\.[a-z0-9]+$/i, "").toLowerCase();
};
var BY_NAME = new Map([
  ...OTHER_REGIONS.map(([name, jewels]) => [normalizeGiftName(name), jewels]),
  ...PICKER.map(([name, , jewels]) => [normalizeGiftName(name), jewels])
]);
var giftJewels = (name, artworkUrl) => {
  const artwork = giftArtworkName(artworkUrl);
  if (artwork && BY_ARTWORK.has(artwork)) {
    return BY_ARTWORK.get(artwork) ?? null;
  }
  return BY_NAME.get(normalizeGiftName(name)) ?? null;
};

// src/images.ts
var IMAGE_SIZES = Object.freeze({
  avatar: 176,
  badge: 64,
  emoji: 96,
  sticker: 256
});
var SIZED_HOSTS = /(^|\.)(ggpht\.com|googleusercontent\.com)$/;
var SIZE_OPTION = /^[swh]\d+$/;
var withScheme = (url) => {
  return url.startsWith("//") ? `https:${url}` : url;
};
var imageAt = (url, size) => {
  if (typeof url !== "string" || !url) {
    return null;
  }
  let parsed;
  try {
    parsed = new URL(withScheme(url));
  } catch {
    return url;
  }
  if (!SIZED_HOSTS.test(parsed.hostname)) {
    return url;
  }
  const path = parsed.pathname;
  const equals = path.lastIndexOf("=");
  if (equals === -1) {
    parsed.pathname = `${path}=s${size}`;
    return parsed.toString();
  }
  const options = path.slice(equals + 1).split("-").filter((option) => option && !SIZE_OPTION.test(option));
  parsed.pathname = `${path.slice(0, equals)}=${[`s${size}`, ...options].join("-")}`;
  return parsed.toString();
};
var largestImage = (thumbnails, size) => {
  const images = Array.isArray(thumbnails) ? thumbnails.filter((image) => typeof image?.url === "string" && image.url) : [];
  if (images.length === 0) {
    return null;
  }
  const largest = images.reduce((best, image) => (image.width ?? 0) >= (best.width ?? 0) ? image : best);
  const url = withScheme(largest.url);
  return size ? imageAt(url, size) : url;
};

// src/monetization.ts
var CURRENCY_ALIASES = [
  ["MX$", "MXN"],
  ["CA$", "CAD"],
  ["NZ$", "NZD"],
  ["HK$", "HKD"],
  ["NT$", "TWD"],
  ["R$", "BRL"],
  ["A$", "AUD"],
  ["US$", "USD"],
  ["₹", "INR"],
  ["£", "GBP"],
  ["€", "EUR"],
  ["¥", "JPY"],
  ["₩", "KRW"],
  ["₱", "PHP"],
  ["₪", "ILS"],
  ["₫", "VND"],
  ["฿", "THB"],
  ["₦", "NGN"],
  ["zł", "PLN"],
  ["Rp", "IDR"],
  ["RM", "MYR"],
  ["S$", "SGD"],
  ["CHF", "CHF"],
  ["SEK", "SEK"],
  ["$", "USD"]
];
var SUPER_CHAT_TIERS = Object.freeze({
  "1e88e5": "blue",
  "00e5ff": "cyan",
  "1de9b6": "teal",
  ffca28: "yellow",
  f57c00: "orange",
  e91e63: "magenta",
  e62117: "red"
});
var GIFT_NAME_MAXIMUM_LENGTH = 60;
var CURRENCY_CODE = /\b([A-Z]{3})\b\s*\$?\s*(?=[\d.,])/;
var supportedCurrencies = null;
var currencyLabels = null;
var currencies = () => {
  supportedCurrencies ??= new Set(Intl.supportedValuesOf("currency").filter((currency) => currency !== "XTS" && currency !== "XXX"));
  return supportedCurrencies;
};
var labels = () => {
  if (currencyLabels) {
    return currencyLabels;
  }
  const found = new Map(CURRENCY_ALIASES);
  for (const currency of currencies()) {
    const formatter = new Intl.NumberFormat("en-US", { style: "currency", currency, currencyDisplay: "symbol" });
    const label = formatter.formatToParts(1).find((part) => part.type === "currency")?.value.replace(/\s+/g, " ");
    if (!label || label === currency || label === "¤" || found.has(label)) {
      continue;
    }
    found.set(label, currency);
  }
  currencyLabels = [...found.entries()].sort(([first], [second]) => second.length - first.length);
  return currencyLabels;
};
var fractionDigits = (currency) => {
  if (!currency || !currencies().has(currency)) {
    return 2;
  }
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
};
var parsePurchaseAmount = (formatted) => {
  if (typeof formatted !== "string" || !formatted.trim()) {
    return { amount: null, currency: null };
  }
  const text = formatted.trim().replace(/\s+/g, " ");
  const code = CURRENCY_CODE.exec(text)?.[1];
  let currency = code && currencies().has(code) ? code : null;
  if (!currency) {
    currency = labels().find(([label]) => text.includes(label))?.[1] ?? null;
  }
  const digits = text.replace(/[^\d.,]/g, "");
  if (!digits) {
    return { amount: null, currency };
  }
  const lastSeparator = Math.max(digits.lastIndexOf("."), digits.lastIndexOf(","));
  let normalized = digits.replace(/[.,]/g, "");
  if (lastSeparator !== -1 && digits.length - lastSeparator - 1 === fractionDigits(currency)) {
    normalized = `${digits.slice(0, lastSeparator).replace(/[.,]/g, "")}.${digits.slice(lastSeparator + 1)}`;
  }
  const amount = Number.parseFloat(normalized);
  return { amount: Number.isFinite(amount) ? amount : null, currency };
};
var superChatTier = (color) => {
  if (typeof color !== "number") {
    return null;
  }
  const rgb = (color & 16777215).toString(16).padStart(6, "0");
  return SUPER_CHAT_TIERS[rgb] ?? null;
};
var memberMonthsOf = (text) => {
  const match = /(\d+)\s*months?\b/i.exec(typeof text === "string" ? text : "");
  const months = match ? Number(match[1]) : null;
  return months !== null && Number.isSafeInteger(months) && months > 0 ? months : null;
};
var giftCountOf = (text) => {
  const match = /\d+/.exec(typeof text === "string" ? text.replace(/[.,](?=\d{3}\b)/g, "") : "");
  const count = match ? Number(match[0]) : 1;
  return Number.isSafeInteger(count) && count > 0 ? count : 1;
};
var giftNameOf = (item) => {
  const label = typeof item?.gift_image_a11y_label === "string" ? item.gift_image_a11y_label : "";
  const fromLabel = /sent a gift,\s*(.+)$/i.exec(label)?.[1]?.trim();
  if (fromLabel) {
    return fromLabel.slice(0, GIFT_NAME_MAXIMUM_LENGTH);
  }
  const line = typeof item?.text?.content === "string" ? item.text.content.trim() : "";
  const fromLine = line.replace(/^sent\s+/i, "").trim();
  return fromLine ? fromLine.slice(0, GIFT_NAME_MAXIMUM_LENGTH) : null;
};
var giftImageOf = (item) => {
  const sources = Array.isArray(item?.gift_image?.sources) ? item.gift_image.sources : [];
  const largest = sources.filter((source) => typeof source?.url === "string" && source.url).sort((first, second) => (second.width ?? 0) - (first.width ?? 0))[0];
  return largest ? withScheme(largest.url) : null;
};

// src/text.ts
var textOf = (value) => {
  if (typeof value === "string") {
    return value;
  }
  if (!value || typeof value !== "object") {
    return "";
  }
  const record = value;
  if (typeof record.simpleText === "string") {
    return record.simpleText;
  }
  if (Array.isArray(record.runs)) {
    return record.runs.map((run) => typeof run?.text === "string" ? run.text : "").join("");
  }
  return typeof record.content === "string" ? record.content : "";
};
var runToString = (run) => {
  if (!run) {
    return "";
  }
  if (run.emoji?.is_custom) {
    const shortcut = run.emoji.shortcuts?.[0];
    if (shortcut) {
      return shortcut;
    }
  }
  if (typeof run.text === "string") {
    return run.text;
  }
  if (typeof run.toString === "function" && run.toString !== Object.prototype.toString) {
    return run.toString();
  }
  return "";
};
var textToString = (node) => {
  if (!node) {
    return "";
  }
  if (Array.isArray(node.runs)) {
    return node.runs.map(runToString).join("");
  }
  if (typeof node.text === "string") {
    return node.text;
  }
  if ("text" in node || "runs" in node) {
    return "";
  }
  return runToString(node);
};

// src/chat.ts
var BADGE_ICON_TYPES = Object.freeze({
  OWNER: "owner",
  MODERATOR: "moderator",
  SPONSOR: "member",
  VERIFIED: "verified"
});
var PAID_ITEM_TYPES = Object.freeze({
  LiveChatPaidMessage: "superchat",
  LiveChatPaidSticker: "supersticker",
  LiveChatMembershipItem: "member",
  LiveChatSponsorshipsGiftPurchaseAnnouncement: "giftmember",
  GiftMessageView: "gift"
});
var UNKNOWN_AUTHOR_ID = "N/A";
var authorName = (name) => {
  const text = typeof name === "string" ? name : textToString(name);
  return text.trim().replace(/^@/, "");
};
var badgeNameOf = (badge) => {
  const name = BADGE_ICON_TYPES[badge?.icon_type];
  if (name) {
    return name;
  }
  if (!badge?.icon_type && Array.isArray(badge?.custom_thumbnail) && badge.custom_thumbnail.length > 0) {
    return "member";
  }
  return null;
};
var readBadge = (badge) => {
  const name = badgeNameOf(badge);
  if (!name) {
    return null;
  }
  return {
    name,
    label: typeof badge.tooltip === "string" ? badge.tooltip : typeof badge.label === "string" ? badge.label : "",
    imageUrl: largestImage(badge.custom_thumbnail, IMAGE_SIZES.badge)
  };
};
var readAuthor = (author) => {
  const id = typeof author?.id === "string" && author.id !== UNKNOWN_AUTHOR_ID ? author.id : "";
  const badges = (Array.isArray(author?.badges) ? author.badges : []).map(readBadge).filter((badge) => badge !== null);
  const has = (name) => badges.some((badge) => badge.name === name);
  return {
    channelId: id,
    name: authorName(author?.name),
    avatarUrl: largestImage(author?.thumbnails, IMAGE_SIZES.avatar),
    badges,
    isOwner: has("owner"),
    isModerator: has("moderator") || author?.is_moderator === true,
    isMember: has("member"),
    isVerified: has("verified") || author?.is_verified === true
  };
};
var readEmotes = (message) => {
  const emotes = [];
  let offset = 0;
  for (const run of Array.isArray(message?.runs) ? message.runs : []) {
    const text = runToString(run);
    if (run?.emoji) {
      const emote = { id: String(run.emoji.emoji_id ?? ""), name: text, start: offset, end: offset + text.length - 1 };
      const url = largestImage(run.emoji.image, IMAGE_SIZES.emoji);
      if (url) {
        emote.url = url;
      }
      emotes.push(emote);
    }
    offset += text.length;
  }
  return emotes;
};
var sentAtOf = (item) => {
  if (Number.isFinite(item?.timestamp) && item.timestamp > 0) {
    return item.timestamp;
  }
  const microseconds = Number(item?.timestamp_usec);
  return Number.isFinite(microseconds) && microseconds > 0 ? Math.floor(microseconds / 1000) : null;
};
var readChatMessage = (item, { isSelf } = {}) => {
  const author = readAuthor(item?.author);
  const text = textToString(item?.message);
  return {
    type: "message",
    id: typeof item?.id === "string" ? item.id : "",
    author,
    text,
    emotes: readEmotes(item?.message),
    sentAt: sentAtOf(item),
    self: isSelf?.(author.channelId, text) === true,
    item
  };
};
var paidAuthorOf = (item) => {
  if (item?.author) {
    return item.author;
  }
  if (typeof item?.author_name?.content === "string") {
    return { id: "", name: item.author_name.content, thumbnails: item.author_avatar?.image ?? [], badges: [] };
  }
  const header = item?.header;
  return {
    id: item?.author_external_channel_id ?? "",
    name: header?.author_name,
    thumbnails: header?.author_photo ?? [],
    badges: header?.author_badges ?? []
  };
};
var headlineOf = (kind, item) => {
  if (kind === "giftmember") {
    return textToString(item.header?.primary_text);
  }
  return [item.header_primary_text, item.header_subtext].map(textToString).filter(Boolean).join(" · ");
};
var readPaidItem = (item, { isSelf } = {}) => {
  const kind = PAID_ITEM_TYPES[item?.type];
  if (!kind) {
    return null;
  }
  const author = readAuthor(paidAuthorOf(item));
  const base = { type: "paid", kind, id: typeof item.id === "string" ? item.id : "", author, sentAt: sentAtOf(item), item };
  if (kind === "gift") {
    const giftName = giftNameOf(item);
    const imageUrl = giftImageOf(item);
    return {
      ...base,
      text: "",
      emotes: [],
      self: isSelf?.(author.channelId, "") === true,
      amountText: "",
      amount: null,
      currency: null,
      tier: null,
      imageUrl,
      headline: giftName ?? "",
      giftName,
      jewels: giftJewels(giftName, imageUrl),
      giftCount: null,
      memberMonths: null,
      milestone: false
    };
  }
  const amountText = typeof item.purchase_amount === "string" ? item.purchase_amount : "";
  const headline = headlineOf(kind, item);
  const text = textToString(item.message);
  const milestoneText = textToString(item.header_primary_text);
  return {
    ...base,
    text,
    emotes: readEmotes(item.message),
    self: isSelf?.(author.channelId, text) === true,
    amountText,
    ...parsePurchaseAmount(amountText),
    tier: kind === "superchat" ? superChatTier(item.header_background_color) : kind === "supersticker" ? superChatTier(item.money_chip_background_color) : null,
    imageUrl: kind === "supersticker" ? largestImage(item.sticker, IMAGE_SIZES.sticker) : null,
    headline,
    giftName: null,
    jewels: null,
    giftCount: kind === "giftmember" ? giftCountOf(headline) : null,
    memberMonths: kind === "member" ? memberMonthsOf(milestoneText) : null,
    milestone: kind === "member" && Boolean(milestoneText)
  };
};
var readPinnedMessage = (message) => {
  if (!message?.id) {
    return null;
  }
  return {
    messageId: message.id,
    text: textToString(message.message),
    author: readAuthor(message.author)
  };
};
var readChatAction = (action, options = {}) => {
  switch (action?.type) {
    case "AddChatItemAction": {
      const item = action.item;
      if (item?.type === "LiveChatTextMessage") {
        return readChatMessage(item, options);
      }
      return readPaidItem(item, options);
    }
    case "MarkChatItemAsDeletedAction":
    case "RemoveChatItemAction": {
      return action.target_item_id ? { type: "deleted", messageId: action.target_item_id } : null;
    }
    case "MarkChatItemsByAuthorAsDeletedAction":
    case "RemoveChatItemByAuthorAction": {
      return action.external_channel_id ? { type: "authorRemoved", channelId: action.external_channel_id } : null;
    }
    case "AddBannerToLiveChatCommand": {
      const banner = action.banner;
      const message = banner?.contents;
      const isPin = String(banner?.banner_type ?? "").includes("PINNED") || message?.type === "LiveChatTextMessage";
      const pin = isPin ? readPinnedMessage(message) : null;
      return pin ? { type: "pinned", pin, bannerId: banner?.action_id ?? null } : null;
    }
    case "RemoveBannerForLiveChatCommand": {
      return { type: "unpinned", bannerId: action.target_action_id ?? null };
    }
    default: {
      return null;
    }
  }
};

// src/emitter.ts
class Emitter {
  #listeners = new Map;
  on(name, listener) {
    let listeners = this.#listeners.get(name);
    if (!listeners) {
      listeners = new Set;
      this.#listeners.set(name, listeners);
    }
    listeners.add(listener);
    return () => this.off(name, listener);
  }
  once(name, listener) {
    const stop = this.on(name, (...parameters) => {
      stop();
      return listener(...parameters);
    });
    return stop;
  }
  off(name, listener) {
    this.#listeners.get(name)?.delete(listener);
  }
  emit(name, ...parameters) {
    const listeners = this.#listeners.get(name);
    if (!listeners || listeners.size === 0) {
      if (name === "error") {
        console.error(...parameters);
      }
      return;
    }
    for (const listener of [...listeners]) {
      try {
        const result = listener(...parameters);
        if (result instanceof Promise) {
          result.catch((error) => this.#failed(name, error));
        }
      } catch (error) {
        this.#failed(name, error);
      }
    }
  }
  #failed(name, error) {
    if (name !== "error" && (this.#listeners.get("error")?.size ?? 0) > 0) {
      this.emit("error", error);
      return;
    }
    console.error(error);
  }
}

// src/menus.ts
var MODERATION_ICONS = Object.freeze({
  delete: ["DELETE"],
  timeout: ["HOURGLASS"],
  ban: ["REMOVE_CIRCLE", "BLOCK", "NOT_INTERESTED"]
});
var PIN_ICONS = Object.freeze(["KEEP", "PUSH_PIN", "PIN"]);
var UNPIN_ICONS = Object.freeze(["KEEP_OFF", "PUSH_PIN_OFF", "UNPIN"]);
var PIN_WORDS = /\b(pin|fijar|anclar)\b/i;
var UNPIN_WORDS = /(unpin|desfijar|dejar de fijar|no fijar)/i;
var UNITS = [
  [/(\d+(?:[.,]\d+)?)\s*(?:segundos?|seconds?|secs?|s)\b/i, 1],
  [/(\d+(?:[.,]\d+)?)\s*(?:minutos?|minutes?|mins?)\b/i, 60],
  [/(\d+(?:[.,]\d+)?)\s*(?:horas?|hours?|hrs?|h)\b/i, 3600],
  [/(\d+(?:[.,]\d+)?)\s*(?:d[ií]as?|days?)\b/i, 86400]
];
var LABEL_KEYS = ["title", "text", "label", "buttonText", "displayText", "optionText", "accessibilityText"];
var MODERATION_KEY = /^(moderate[A-Za-z]*|liveChatAction)Endpoint$/;
var OUTLINE_SKIPPED_KEYS = new Set(["params", "trackingParams", "clickTrackingParams", "loggingDirectives", "accessibility"]);
var OUTLINE_LIMIT = 2000;
var OUTLINE_DEPTH = 16;
var DEFAULT_TIMEOUT_SECONDS = 300;
var secondsIn = (words) => {
  for (const [pattern, unit] of UNITS) {
    const match = String(words ?? "").match(pattern);
    if (match?.[1]) {
      return Math.round(Number(match[1].replace(",", ".")) * unit);
    }
  }
  return null;
};
var pathOf = (apiUrl) => {
  return `/${String(apiUrl ?? "live_chat/moderate").replace(/^\/?(youtubei\/v1\/)?/, "")}`;
};
var findModerationCalls = (raw) => {
  const calls = [];
  const seen = new WeakSet;
  const walk = (value, label) => {
    if (!value || typeof value !== "object" || seen.has(value)) {
      return;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, label);
      }
      return;
    }
    const record = value;
    const own = LABEL_KEYS.map((key) => textOf(record[key])).find(Boolean) || null;
    const here = own ?? label;
    for (const [key, inner] of Object.entries(record)) {
      if (MODERATION_KEY.test(key) && typeof inner?.params === "string") {
        calls.push({ path: pathOf(record.commandMetadata?.webCommandMetadata?.apiUrl), params: inner.params, label: here, seconds: secondsIn(here) });
      } else if (key !== "commandMetadata") {
        walk(inner, here);
      }
    }
  };
  walk(raw, null);
  return calls;
};
var chooseCall = (calls, seconds) => {
  const timed = calls.filter((call) => call.seconds !== null);
  if (timed.length > 0) {
    const wanted = seconds !== null && Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_TIMEOUT_SECONDS;
    return timed.reduce((best, call) => Math.abs(call.seconds - wanted) < Math.abs(best.seconds - wanted) ? call : best);
  }
  return calls.at(-1) ?? null;
};
var shortestCall = (calls) => {
  return calls.filter((call) => call.seconds !== null).reduce((best, call) => best === null || call.seconds < best.seconds ? call : best, null);
};
var findMenuOption = (raw, icons) => {
  const seen = new WeakSet;
  const walk = (value) => {
    if (!value || typeof value !== "object" || seen.has(value)) {
      return null;
    }
    seen.add(value);
    if (!Array.isArray(value) && icons.includes(value.icon?.iconType)) {
      return value;
    }
    for (const inner of Object.values(value)) {
      const found = walk(inner);
      if (found) {
        return found;
      }
    }
    return null;
  };
  return walk(raw);
};
var outline = (raw) => {
  const seen = new WeakSet;
  const shape = (value, depth) => {
    if (typeof value === "string") {
      return value.length > 40 ? "…" : value;
    }
    if (!value || typeof value !== "object") {
      return value;
    }
    if (seen.has(value) || depth > OUTLINE_DEPTH) {
      return "…";
    }
    seen.add(value);
    if (Array.isArray(value)) {
      return value.slice(0, 8).map((item) => shape(item, depth + 1));
    }
    const record = value;
    const words = textOf(record);
    if (words && (record.simpleText !== undefined || record.runs !== undefined)) {
      return words.slice(0, 60);
    }
    return Object.fromEntries(Object.entries(record).filter(([key]) => !OUTLINE_SKIPPED_KEYS.has(key)).map(([key, inner]) => [key, shape(inner, depth + 1)]));
  };
  const text = JSON.stringify(shape(raw, 0)) ?? "";
  return text.length > OUTLINE_LIMIT ? `${text.slice(0, OUTLINE_LIMIT)}…` : text;
};
var menuIcons = (entries) => {
  return entries.map((entry) => entry.icon_type).filter((icon) => typeof icon === "string");
};
var findOption = (entries, { icons, words = null, avoid = null }) => {
  const offered = menuIcons(entries);
  const byIcon = icons.find((candidate) => offered.includes(candidate));
  if (byIcon) {
    return byIcon;
  }
  if (!words) {
    return null;
  }
  const byWords = entries.find((entry) => {
    const text = textOf(entry.text) || String(entry.text ?? "");
    return typeof entry.icon_type === "string" && words.test(text) && !(avoid && avoid.test(text));
  });
  return byWords?.icon_type ?? null;
};
var opensDialog = (entry) => {
  let command = entry?.endpoint?.command;
  if (Array.isArray(command?.commands)) {
    command = command.commands.at(-1);
  }
  return Boolean(command) && typeof command.getApiPath !== "function";
};

// src/video.ts
var MEMBERS_ONLY_BADGE_STYLE = "BADGE_STYLE_TYPE_MEMBERS_ONLY";
var stringOf = (value) => {
  if (typeof value === "string") {
    return value;
  }
  if (value && typeof value === "object" && typeof value.toString === "function" && value.toString !== Object.prototype.toString) {
    const text = value.toString();
    return text === "N/A" ? "" : text;
  }
  return "";
};
var readStoryboard = (boards) => {
  const candidates = (Array.isArray(boards) ? boards : []).filter((board) => board?.thumbnail_count > 1 && typeof board.template_url === "string" && board.template_url.includes("$M")).sort((first, second) => second.thumbnail_width - first.thumbnail_width);
  const board = candidates[0];
  if (!board) {
    return null;
  }
  return {
    templateUrl: board.template_url,
    thumbnailWidth: board.thumbnail_width,
    thumbnailHeight: board.thumbnail_height,
    thumbnailCount: board.thumbnail_count,
    columns: board.columns,
    rows: board.rows
  };
};
var readVideo = (info, videoId = info?.basic_info?.id ?? "") => {
  const basic = info?.basic_info ?? {};
  const thumbnails = Array.isArray(basic.thumbnail) ? basic.thumbnail : [];
  const thumbnail = thumbnails.at(-1)?.url;
  const badges = Array.isArray(info?.primary_info?.badges) ? info.primary_info.badges : [];
  const start = basic.start_timestamp;
  const startedAt = start instanceof Date ? start.getTime() : null;
  const category = typeof basic.category === "string" && basic.category ? basic.category : null;
  const game = stringOf(info?.game_info?.title) || null;
  return {
    id: videoId,
    title: typeof basic.title === "string" ? basic.title : "",
    channelId: typeof basic.channel_id === "string" ? basic.channel_id : "",
    channelName: basic.author || basic.channel?.name || "",
    thumbnailUrl: typeof thumbnail === "string" ? withScheme(thumbnail) : null,
    live: basic.is_live === true,
    upcoming: basic.is_upcoming === true,
    processing: basic.is_post_live_dvr === true,
    membersOnly: badges.some((badge) => badge?.style === MEMBERS_ONLY_BADGE_STYLE),
    category,
    game,
    startedAt: Number.isFinite(startedAt) ? startedAt : null,
    durationSeconds: Number.isFinite(basic.duration) ? basic.duration : 0,
    storyboard: readStoryboard(info?.storyboards?.boards)
  };
};
var frameTimes = (storyboard, durationSeconds) => {
  const count = storyboard.thumbnailCount;
  return Array.from({ length: count }, (_, index) => Math.round(index * durationSeconds / count));
};
var chooseFrames = (storyboard, durationSeconds, maximum) => {
  const times = frameTimes(storyboard, durationSeconds);
  const step = Math.max(1, Math.ceil(times.length / Math.max(1, maximum)));
  const frames = [];
  for (let index = 0;index < times.length; index += step) {
    frames.push({ index, seconds: times[index] });
  }
  return frames;
};
var frameSource = (storyboard, index) => {
  const perSheet = storyboard.columns * storyboard.rows;
  const position = index % perSheet;
  return {
    sheet: Math.floor(index / perSheet),
    left: position % storyboard.columns * storyboard.thumbnailWidth,
    top: Math.floor(position / storyboard.columns) * storyboard.thumbnailHeight
  };
};
var sheetUrl = (storyboard, sheet) => {
  return storyboard.templateUrl.replace("$M", String(sheet));
};

// src/liveChat.ts
var POLL_INTERVAL_MILLISECONDS = 2000;
var POLL_INTERVAL_MINIMUM_MILLISECONDS = 250;
var POLL_INTERVAL_MAXIMUM_MILLISECONDS = 1e4;
var RECHECK_MILLISECONDS = 30000;
var RETRY_DELAYS = Object.freeze([5000, 1e4, 20000, 40000, 60000]);
var ERROR_THRESHOLD = 3;
var RECENT_ITEMS = 1000;
var SELF_ECHO_MILLISECONDS = 60000;
var START_CLOCK_MARGIN_MILLISECONDS = 5000;
var LIVE_VIDEOS_REMEMBERED = 20;
var CHAT_PATH = "/live_chat/get_live_chat";
var CONTEXT_MENU_PATH = "live_chat/get_item_context_menu";
var clamp = (value, minimum, maximum) => {
  return Math.min(maximum, Math.max(minimum, value));
};
var isAccessDenied = (error) => {
  const details = `${error?.message ?? ""} ${typeof error?.info === "string" ? error.info : ""}`;
  return /status code (401|403)\b/.test(details) || /(members?[- ]only|channel(?:'s)? members?|membership|PERMISSION_DENIED)/i.test(details);
};
var isRestricted = (contents) => {
  return contents.actions.some((action) => action?.type === "LiveChatRestrictedParticipation" || action?.item?.type === "LiveChatRestrictedParticipation");
};
var isChatItem = (event) => {
  const type = event?.type;
  return type === "message" || type === "paid";
};

class LiveChat extends Emitter {
  #session;
  #readingSession;
  #signedIn;
  #channel;
  #videoId;
  #view;
  #pollInterval;
  #recheck;
  #retryDelays;
  #errorThreshold;
  #now;
  #timers;
  #running = false;
  #connection = null;
  #reconnectTimer = null;
  #livenessTimer = null;
  #errors = 0;
  #reconnects = 0;
  #announced = [];
  #endedVideos = [];
  #recent = new Map;
  #pinned = null;
  #canPin = null;
  #learningPinning = false;
  #selfChannelId = null;
  #sent = new Map;
  constructor(options) {
    super();
    if (!options.channel && !options.videoId) {
      throw new Error("A LiveChat needs a channel to follow or a video to read.");
    }
    this.#session = options.session;
    this.#readingSession = options.readingSession ?? options.session;
    this.#signedIn = options.signedIn ?? false;
    this.#channel = options.videoId ? null : options.channel ?? null;
    this.#videoId = options.videoId ?? null;
    this.#view = options.view ?? "all";
    this.#pollInterval = clamp(options.pollIntervalMilliseconds ?? POLL_INTERVAL_MILLISECONDS, POLL_INTERVAL_MINIMUM_MILLISECONDS, POLL_INTERVAL_MAXIMUM_MILLISECONDS);
    this.#recheck = Math.max(0, options.recheckMilliseconds ?? RECHECK_MILLISECONDS);
    this.#retryDelays = options.retryDelays?.length ? options.retryDelays : RETRY_DELAYS;
    this.#errorThreshold = Math.max(1, options.errorThreshold ?? ERROR_THRESHOLD);
    this.#now = options.now ?? (() => Date.now());
    this.#timers = options.timers ?? { setTimeout: (callback, milliseconds) => setTimeout(callback, milliseconds), clearTimeout: (timer) => clearTimeout(timer) };
  }
  get video() {
    return this.#connection?.video ?? null;
  }
  get videoId() {
    return this.#connection?.videoId ?? null;
  }
  get connected() {
    return this.#connection?.joined === true;
  }
  get running() {
    return this.#running;
  }
  get selfChannelId() {
    return this.#selfChannelId;
  }
  get pinned() {
    return this.#pinned?.pin ?? null;
  }
  get canPin() {
    return this.#canPin;
  }
  start() {
    if (this.#running) {
      return;
    }
    this.#running = true;
    this.#errors = 0;
    this.#reconnects = 0;
    this.#connect();
  }
  stop() {
    this.#running = false;
    this.#release();
    this.#pinned = null;
    if (this.#reconnectTimer) {
      this.#timers.clearTimeout(this.#reconnectTimer);
      this.#reconnectTimer = null;
    }
  }
  async refreshVideo() {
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
  async#connect() {
    if (!this.#running) {
      return;
    }
    try {
      const videoId = this.#videoId ?? await findLiveVideo(this.#session, this.#channel);
      if (!this.#running) {
        return;
      }
      if (!videoId) {
        this.#release();
        this.#forgetPinned();
        this.emit("offline", { retryIn: this.#recheck });
        this.#schedule(this.#recheck);
        return;
      }
      await this.#open(videoId);
    } catch (error) {
      this.emit("error", error);
      this.#retry("it couldn't connect");
    }
  }
  async#open(videoId) {
    this.#release();
    if (this.#pinned && this.#pinned.videoId !== videoId) {
      this.#forgetPinned();
    }
    const info = await this.#session.getInfo(videoId);
    const video = readVideo(info, videoId);
    if (!this.#running) {
      return;
    }
    if (!video.live && !video.upcoming) {
      this.#over(video);
      return;
    }
    let chat;
    try {
      chat = info.getLiveChat();
    } catch (error) {
      const members = video.membersOnly ? " The stream is members-only: the signed-in account has to be a member of the channel." : "";
      throw new Error(`Live chat isn't available for video ${videoId}: ${error?.message}.${members}`, { cause: error });
    }
    const token = info.livechat?.continuation;
    if (typeof token !== "string" || !token) {
      throw new Error(`Live chat isn't available for video ${videoId}: YouTube gave no way to read it.`);
    }
    const connection = {
      videoId,
      video,
      chat,
      token,
      reading: video.membersOnly ? this.#session : this.#readingSession,
      joined: false,
      viewChosen: this.#view === "top",
      timer: null
    };
    this.#connection = connection;
    this.#errors = 0;
    if (video.live) {
      this.#announce(video, { alreadyLive: true, startedAt: null });
    } else {
      this.emit("waiting", video);
      this.#watchLiveness(connection, this.#now());
    }
    this.#poll(connection);
  }
  #release() {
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
  #schedule(delay) {
    if (!this.#running || this.#reconnectTimer) {
      return;
    }
    this.#reconnectTimer = this.#timers.setTimeout(() => {
      this.#reconnectTimer = null;
      this.#connect();
    }, delay);
  }
  #retry(reason) {
    if (!this.#running || this.#reconnectTimer) {
      return;
    }
    const delay = this.#retryDelays[Math.min(this.#reconnects, this.#retryDelays.length - 1)] ?? RECHECK_MILLISECONDS;
    this.#reconnects += 1;
    this.#release();
    this.emit("reconnecting", { reason, retryIn: delay });
    this.#schedule(delay);
  }
  #announce(video, details) {
    if (this.#announced.includes(video.id)) {
      return;
    }
    this.#announced = [...this.#announced, video.id].slice(-LIVE_VIDEOS_REMEMBERED);
    this.emit("live", video, details);
  }
  #watchLiveness(connection, notLiveAt) {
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
            this.emit("reconnecting", { reason: `the channel now broadcasts ${videoId}`, retryIn: 0 });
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
          const trusted = video.startedAt !== null && video.startedAt >= notLiveAt && video.startedAt <= this.#now() + START_CLOCK_MARGIN_MILLISECONDS;
          this.#announce(video, { alreadyLive: false, startedAt: trusted ? video.startedAt : null });
          return;
        }
        this.#watchLiveness(connection, this.#now());
      } catch (error) {
        this.emit("error", error);
        if (connection === this.#connection) {
          this.#watchLiveness(connection, notLiveAt);
        }
      }
    }, this.#recheck);
  }
  async#poll(connection) {
    if (connection !== this.#connection) {
      return;
    }
    let contents;
    try {
      contents = await this.#read(connection);
    } catch (error) {
      if (connection !== this.#connection) {
        return;
      }
      this.emit("error", error);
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
    if (!contents || !Array.isArray(contents.actions)) {
      this.#ended(connection);
      return;
    }
    this.#errors = 0;
    this.#reconnects = 0;
    connection.token = contents.continuation?.token || connection.token;
    if (!connection.viewChosen) {
      connection.viewChosen = true;
      const allMessages = contents.header?.view_selector?.sub_menu_items?.at?.(1);
      if (typeof allMessages?.continuation === "string" && allMessages.continuation && !allMessages.selected) {
        connection.token = allMessages.continuation;
        this.#poll(connection);
        return;
      }
    }
    if (!connection.joined) {
      connection.joined = true;
      const earlier = contents.actions.map((action) => this.#take(action, { quiet: true })).filter(isChatItem);
      this.emit("connected", { video: connection.video, earlier });
    } else {
      for (const action of contents.actions) {
        if (connection !== this.#connection) {
          return;
        }
        this.emit("action", action);
        this.#take(action, { quiet: false });
      }
    }
    this.#next(connection);
  }
  #next(connection) {
    if (connection !== this.#connection) {
      return;
    }
    connection.timer = this.#timers.setTimeout(() => {
      connection.timer = null;
      this.#poll(connection);
    }, this.#pollInterval);
  }
  async#read(connection) {
    let response;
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
  #readAsMember(connection) {
    if (connection.reading === this.#session || !this.#signedIn) {
      return false;
    }
    connection.reading = this.#session;
    return true;
  }
  #ended(connection) {
    this.#release();
    this.#over(connection.video);
  }
  #over(video) {
    this.#forgetPinned();
    if (!this.#endedVideos.includes(video.id)) {
      this.#endedVideos = [...this.#endedVideos, video.id].slice(-LIVE_VIDEOS_REMEMBERED);
      this.emit("ended", video);
    } else if (this.#channel) {
      this.emit("offline", { retryIn: this.#recheck });
    }
    if (this.#channel) {
      this.#schedule(this.#recheck);
      return;
    }
    this.#running = false;
  }
  #take(action, { quiet }) {
    const event = readChatAction(action, { isSelf: (channelId, text) => this.#isSelf(channelId, text) });
    if (!event) {
      return null;
    }
    switch (event.type) {
      case "message":
      case "paid": {
        this.#remember(event.id, event.item);
        if (event.self && event.author.channelId && !this.#selfChannelId) {
          this.#selfChannelId = event.author.channelId;
        }
        if (!quiet) {
          if (event.type === "message") {
            this.emit("message", event);
          } else {
            this.emit("paid", event);
          }
        }
        return event;
      }
      case "deleted": {
        if (!quiet) {
          this.emit("deleted", event.messageId);
        }
        return event;
      }
      case "authorRemoved": {
        if (!quiet) {
          this.emit("authorRemoved", event.channelId);
        }
        return event;
      }
      case "pinned": {
        this.#pinned = { videoId: this.#connection?.videoId ?? "", bannerId: event.bannerId, pin: event.pin, item: action?.banner?.contents ?? null };
        this.emit("pinned", event.pin);
        return event;
      }
      case "unpinned": {
        if (this.#pinned && (!this.#pinned.bannerId || !event.bannerId || event.bannerId === this.#pinned.bannerId)) {
          this.#pinned = null;
          this.emit("pinned", null);
        }
        return event;
      }
      default: {
        return event;
      }
    }
  }
  #forgetPinned() {
    if (this.#pinned) {
      this.#pinned = null;
      this.emit("pinned", null);
    }
  }
  #remember(messageId, item) {
    if (!messageId || !item) {
      return;
    }
    this.#recent.delete(messageId);
    this.#recent.set(messageId, item);
    if (this.#recent.size > RECENT_ITEMS) {
      this.#recent.delete(this.#recent.keys().next().value);
    }
    if (this.#canPin === null && this.#signedIn && !this.#learningPinning) {
      this.#learningPinning = true;
      this.#learnPinning().finally(() => {
        this.#learningPinning = false;
      });
    }
  }
  #isSelf(channelId, text) {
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
  async sendMessage(text) {
    const connection = this.#connection;
    if (!this.#signedIn) {
      return { ok: false, reason: "not-signed-in" };
    }
    if (!connection) {
      return { ok: false, reason: "offline" };
    }
    const time = this.#now();
    for (const [sent, at] of this.#sent) {
      if (time - at > SELF_ECHO_MILLISECONDS) {
        this.#sent.delete(sent);
      }
    }
    this.#sent.set(text, time);
    let actions;
    try {
      actions = await connection.chat.sendMessage(text);
    } catch (error) {
      this.emit("error", error);
      return { ok: false, reason: "failed" };
    }
    const echoed = (Array.isArray(actions) ? actions : []).find((action) => action?.item?.id)?.item ?? null;
    if (echoed?.author?.id && echoed.author.id !== "N/A" && !this.#selfChannelId) {
      this.#selfChannelId = echoed.author.id;
    }
    if (echoed?.id) {
      this.#remember(echoed.id, echoed);
    }
    return { ok: true, messageId: echoed?.id ?? null };
  }
  async#findInMenu(item, { icons, words = null, avoid = null, what, missing = "unsupported" }) {
    const connection = this.#connection;
    if (!connection) {
      return { ok: false, reason: "offline" };
    }
    let menu;
    try {
      menu = await connection.chat.getItemMenu(item);
    } catch (error) {
      this.emit("error", error);
      return { ok: false, reason: "failed" };
    }
    const entries = menu.items().filter(Boolean);
    const offered = menuIcons(entries);
    const moderates = offered.includes("DELETE");
    if (moderates) {
      const allowed = Boolean(findOption(entries, { icons: PIN_ICONS, words: PIN_WORDS, avoid: UNPIN_WORDS }));
      if (allowed !== this.#canPin) {
        this.#canPin = allowed;
        this.emit("pinning", allowed);
      }
    }
    const icon = findOption(entries, { icons, words, avoid });
    if (!icon) {
      this.emit("unrecognized", { what: `the "${what}" option in a message's menu`, outline: offered.join(", ") || "nothing" });
      return { ok: false, reason: moderates ? missing : "missing-permission" };
    }
    return { ok: true, menu, icon, entry: entries.find((candidate) => candidate.icon_type === icon) };
  }
  async#learnPinning() {
    const item = [...this.#recent.values()].at(-1);
    if (item) {
      await this.#findInMenu(item, { icons: PIN_ICONS, words: PIN_WORDS, avoid: UNPIN_WORDS, what: "pin", missing: "owner-only" });
    }
  }
  async#choose(item, options) {
    const found = await this.#findInMenu(item, options);
    if (!found.ok) {
      return found;
    }
    if (opensDialog(found.entry)) {
      if (options.dialogs) {
        return { ok: false, reason: "dialog", entry: found.entry };
      }
      this.emit("unrecognized", { what: `the dialog "${options.what}" opens`, outline: outline(found.entry?.endpoint?.payload) });
      return { ok: false, reason: "unsupported" };
    }
    try {
      await found.menu.selectItem(found.icon);
    } catch (error) {
      this.emit("error", error);
      return { ok: false, reason: "failed" };
    }
    return { ok: true };
  }
  async#throughDialog(item, entry, kind, seconds, { shortest = false } = {}) {
    const endpoint = entry?.endpoint;
    let raw = [endpoint?.payload, ...(endpoint?.commands ?? []).map((command) => command?.payload)];
    let calls = findModerationCalls(raw);
    if (calls.length === 0 && item?.menu_endpoint?.payload) {
      try {
        const path = `/${String(item.menu_endpoint.metadata?.api_url ?? CONTEXT_MENU_PATH).replace(/^\//, "")}`;
        const response = await this.#session.actions.execute(path, { ...item.menu_endpoint.payload });
        raw = findMenuOption(response?.data, MODERATION_ICONS[kind]) ?? response?.data;
        calls = findModerationCalls(raw);
      } catch (error) {
        this.emit("error", error);
      }
    }
    const call = shortest ? shortestCall(calls) : chooseCall(calls, kind === "timeout" ? seconds : null);
    if (!call) {
      this.emit("unrecognized", { what: `the ${kind} in YouTube's dialog`, outline: outline(raw) });
      return { ok: false, reason: "unsupported" };
    }
    try {
      await this.#session.actions.execute(call.path, { params: call.params });
    } catch (error) {
      this.emit("error", error);
      return { ok: false, reason: "failed" };
    }
    return kind === "timeout" && call.seconds !== null ? { ok: true, seconds: call.seconds } : { ok: true };
  }
  #item(messageId) {
    if (!this.#signedIn) {
      return { ok: false, reason: "not-signed-in" };
    }
    if (!this.#connection) {
      return { ok: false, reason: "offline" };
    }
    const item = this.#recent.get(messageId);
    return item ? { ok: true, item } : { ok: false, reason: "message-gone" };
  }
  async moderate(messageId, kind, { seconds = null } = {}) {
    const found = this.#item(messageId);
    if (!found.ok) {
      return found;
    }
    const result = await this.#choose(found.item, { icons: MODERATION_ICONS[kind], what: kind, dialogs: true });
    if (!result.ok && result.reason === "dialog") {
      return this.#throughDialog(found.item, result.entry, kind, seconds);
    }
    return result;
  }
  async shortenTimeout(messageId) {
    const found = this.#item(messageId);
    if (!found.ok) {
      return found;
    }
    const option = await this.#findInMenu(found.item, { icons: MODERATION_ICONS.timeout, what: "timeout" });
    if (!option.ok) {
      return option;
    }
    if (!opensDialog(option.entry)) {
      this.emit("unrecognized", { what: "the lengths of a timeout", outline: "the timeout option offers none" });
      return { ok: false, reason: "unsupported" };
    }
    return this.#throughDialog(found.item, option.entry, "timeout", null, { shortest: true });
  }
  async pin(messageId) {
    const found = this.#item(messageId);
    if (!found.ok) {
      return found;
    }
    return this.#choose(found.item, { icons: PIN_ICONS, words: PIN_WORDS, avoid: UNPIN_WORDS, what: "pin", missing: "owner-only" });
  }
  async unpin() {
    if (!this.#signedIn) {
      return { ok: false, reason: "not-signed-in" };
    }
    if (!this.#connection) {
      return { ok: false, reason: "offline" };
    }
    if (!this.#pinned?.item) {
      return { ok: false, reason: "not-pinned" };
    }
    return this.#choose(this.#pinned.item, { icons: UNPIN_ICONS, words: UNPIN_WORDS, what: "unpin", missing: "owner-only" });
  }
  async sendAndPin(text) {
    if (!this.#signedIn) {
      return { ok: false, reason: "not-signed-in" };
    }
    if (!this.#connection) {
      return { ok: false, reason: "offline" };
    }
    if (this.#canPin === null) {
      await this.#learnPinning();
    }
    if (this.#canPin === false) {
      return { ok: false, reason: "owner-only" };
    }
    const sent = await this.sendMessage(text);
    if (!sent.ok) {
      return sent;
    }
    if (!sent.messageId) {
      return { ok: false, reason: "failed" };
    }
    const pinned = await this.pin(sent.messageId);
    return pinned.ok ? { ok: true, messageId: sent.messageId } : pinned;
  }
}
var liveChat_default = LiveChat;

// src/parserLogging.ts
import { Parser } from "youtubei.js";
var SELF_HEALING = new Set(["class_not_found", "class_changed"]);
var PARSER_REPEAT_MILLISECONDS = 60 * 60000;
var consoleLog = ({ message, details }) => {
  console.warn(message, details);
};
var createParserErrorHandler = ({ log = consoleLog, now = () => Date.now() } = {}) => {
  const told = new Map;
  return ({ classname, error, error_type: errorType, expected, classdata } = {}) => {
    if (errorType && SELF_HEALING.has(errorType)) {
      return false;
    }
    const wanted = expected ? [expected].flat().join(" | ") : null;
    const signature = `${errorType}|${classname}|${wanted}`;
    const time = now();
    const last = told.get(signature);
    if (last && time - last.at < PARSER_REPEAT_MILLISECONDS) {
      last.repeats += 1;
      return false;
    }
    told.set(signature, { at: time, repeats: 0 });
    const details = {};
    if (wanted) {
      details.expected = wanted;
    }
    const section = classdata?.targetId ?? classdata?.sectionIdentifier;
    if (typeof section === "string" && section) {
      details.section = section;
    }
    if (error instanceof Error && error.message) {
      details.error = error.message;
    }
    if (last?.repeats) {
      details.repeatsSinceLastTold = last.repeats;
    }
    log({ message: `[youtube] parser ${errorType || "error"} on ${classname || "unknown node"}`, details });
    return true;
  };
};
var installed = null;
var quietParserLogs = (options = {}) => {
  if (installed) {
    return;
  }
  installed = createParserErrorHandler(options);
  Parser.setParserErrorHandler(installed);
};

// src/session.ts
import { Innertube } from "youtubei.js";
var COOKIE_PROBLEMS = Object.freeze({
  truncated: 'The cookies have a "…" in them: they were copied from a view that cuts long values, and part of them is missing.',
  "not-ascii": "The cookies have a character no HTTP header may carry.",
  "no-session": "The cookies have none of the ones that sign a session in (SID, SAPISID, __Secure-1PSID…), so YouTube would see an anonymous visitor.",
  "no-signing-cookie": "The cookies have no SAPISID, which signs requests: chat would read, and every message sent would fail with 401."
});

class CookieError extends Error {
  problem;
  offset;
  constructor(problem, offset = null) {
    super(`${COOKIE_PROBLEMS[problem]}${offset === null ? "" : ` (at ${offset})`} Copy them from Chrome's DevTools: the Network tab, right-click a youtube.com request, Copy > Copy as cURL, and take the -b value.`);
    this.name = "CookieError";
    this.problem = problem;
    this.offset = offset;
  }
}
var createSession = async ({ cookies, language, fetch } = {}) => {
  if (cookies) {
    const check = checkCookies(cookies);
    if (!check.ok) {
      throw new CookieError(check.problem, check.offset ?? null);
    }
  }
  return Innertube.create({
    retrieve_player: false,
    ...cookies ? { cookie: cookies } : {},
    ...language ? { lang: language } : {},
    ...fetch ? { fetch } : {}
  });
};

// src/youtube.ts
class YouTube {
  #session;
  #readingSession;
  #signedIn;
  constructor(session, { signedIn = false, readingSession = session } = {}) {
    this.#session = session;
    this.#readingSession = readingSession;
    this.#signedIn = signedIn;
  }
  static async create({ parserLogs = true, ...options } = {}) {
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
  get session() {
    return this.#session;
  }
  get signedIn() {
    return this.#signedIn;
  }
  findLiveVideo(channel) {
    return findLiveVideo(this.#session, channel);
  }
  async video(videoId) {
    return readVideo(await this.#session.getInfo(videoId), videoId);
  }
  async transcript(videoId) {
    try {
      const info = await this.#session.getInfo(videoId);
      const transcript = await info.getTranscript();
      const segments = transcript?.transcript?.content?.body?.initial_segments ?? [];
      const lines = segments.map((segment) => ({ seconds: Math.floor(Number(segment.start_ms) / 1000), text: segment.snippet?.toString?.()?.trim() ?? "" })).filter((line) => Number.isFinite(line.seconds) && line.text);
      return lines.length > 0 ? lines : null;
    } catch {
      return null;
    }
  }
  liveChat(options) {
    return new LiveChat({ ...options, session: this.#session, readingSession: this.#readingSession, signedIn: this.#signedIn });
  }
}
var youtube_default = YouTube;
export {
  BADGE_ICON_TYPES,
  CHANNEL_ID_PATTERN,
  CookieError,
  ERROR_THRESHOLD,
  Emitter,
  HANDLE_PATTERN,
  IMAGE_SIZES,
  liveChat_default as LiveChat,
  MODERATION_ICONS,
  PAID_ITEM_TYPES,
  PARSER_REPEAT_MILLISECONDS,
  PIN_ICONS,
  PIN_WORDS,
  POLL_INTERVAL_MAXIMUM_MILLISECONDS,
  POLL_INTERVAL_MILLISECONDS,
  POLL_INTERVAL_MINIMUM_MILLISECONDS,
  RECHECK_MILLISECONDS,
  RETRY_DELAYS,
  SESSION_COOKIE_NAMES,
  SIGNING_COOKIE_NAME,
  UNPIN_ICONS,
  UNPIN_WORDS,
  VIDEO_ID_PATTERN,
  youtube_default as YouTube,
  authorName,
  badgeNameOf,
  channelPath,
  checkChannel,
  checkCookies,
  chooseCall,
  chooseFrames,
  cookieNames,
  createParserErrorHandler,
  createSession,
  findLiveLockup,
  findLiveVideo,
  findMenuOption,
  findModerationCalls,
  findOption,
  frameSource,
  frameTimes,
  giftArtworkName,
  giftCountOf,
  giftImageOf,
  giftJewels,
  giftNameOf,
  imageAt,
  isChannelId,
  isHandle,
  isVideoId,
  largestImage,
  memberMonthsOf,
  menuIcons,
  normalizeGiftName,
  opensDialog,
  outline,
  parsePurchaseAmount,
  quietParserLogs,
  readAuthor,
  readChatAction,
  readChatMessage,
  readEmotes,
  readPaidItem,
  readPinnedMessage,
  readVideo,
  runToString,
  secondsIn,
  sheetUrl,
  shortestCall,
  superChatTier,
  textOf,
  textToString,
  withScheme
};

//# debugId=1B00E67BD4348EFA64756E2164756E21
//# sourceMappingURL=index.js.map
