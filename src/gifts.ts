/**
 * What YouTube's Gifts cost, in Jewels.
 *
 * YouTube doesn't say what a Gift cost: chat brings only its name (in the
 * session's language, English by default) and its artwork. Its price comes
 * from the gift picker (all 97 Gifts, copied from it on 2026-11-01) and, by
 * name only, from the Gifts other regions get (stogia.jp's list, 2026-10).
 *
 * A Gift is found by its artwork's file first, then by its name, as the two
 * don't always agree: the file "guitar" is the 7,800-Jewel Rock star, while
 * the Gift named Guitar is "get_loud", 1,000. A Gift that isn't here has no
 * price, never a guess.
 *
 * @module
 */

// The gift picker: [name, artwork file (without its extension), Jewels].
const PICKER: ReadonlyArray<readonly [string, string, number]> = [
  ['Saxophone', 'saxophone', 250],
  ['PEPERO Heart attack', 'pepero_heart_attack', 311],
  ['Aura farming', 'aura_farming', 2500],
  ['Gold coin', 'gold_coin_v2_320x320', 10],
  ['?', 'question_mark', 200],
  ['Hiding', 'hiding', 10],
  ['Gaming capybara', 'gaming_capybara', 20],
  ['Garlic', 'garlic', 20],
  ['Glass rose', 'glass_rose', 100],
  ['Star', 'silver_star_v2_320x320', 2],
  ['Soccerball', 'soccerball', 20],
  ['KO', 'ko', 200],
  ['Jammin', 'cat_jammin', 200],
  ['Party hat', 'party_hat_320x320', 20],
  ['Fox on donut', 'fox_donut', 60],
  ['Treat', 'treat', 5],
  ['GGEZ', 'ggez', 20],
  ['Press F', 'press_f', 10],
  ['Goooool!', 'goooool', 80],
  ['Clock it', 'clock_it', 80],
  ['100', 'one_hundred_v2_320x320', 2],
  ['Sparkles', 'sparkles_v2_320x320', 2],
  ['W', 'w_key', 10],
  ['Chili', 'chili_v2_320x320', 6],
  ['X1', 'x1', 6],
  ['PEPERO Heart eyes', 'pepero_heart_eyes', 20],
  ['PEPERO Yummy!', 'pepero_yummy', 20],
  ['Picante', 'picante', 60],
  ['Six seven', 'six_seven', 67],
  ['PEPERO Look at me', 'pepero_look_at_me', 111],
  ['PEPERO So sweet', 'pepero_so_sweet', 111],
  ["PEPERO That's nuts", 'pepero_thats_nuts', 111],
  ['Tacos', 'tacos', 180],
  ['Laughing disco', 'lol', 250],
  ['Rock on', 'rock_on', 250],
  ['Sad chihuahua', 'sad_chihuahua', 250],
  ['MVP', 'mvp_crown', 250],
  ['Clapping seal', 'seal_of_approval', 250],
  ['GG gravestone', 'gg_gravestone', 250],
  ['Girl power', 'girl_power', 300],
  ['PEPERO Boop', 'pepero_boop', 311],
  ['Finger heart', 'finger_heart', 350],
  ['Caramelo napping', 'caramelo_napping', 380],
  ['Fortune cookie', 'fortune_cookie', 380],
  ['Blowfish', 'blowfish', 450],
  ['Power potion', 'power_potion', 500],
  ['Controller', 'controller', 500],
  ['Shopping cart', 'shopping_cart', 550],
  ['Mic drop', 'mic_drop', 600],
  ['Latte', 'latte', 600],
  ['Mystery gift', 'surprise', 650],
  ['Squirrel cup', 'squirrel_cup', 750],
  ['Let em cook', 'let_em_cook', 750],
  ['GG keys', 'gg_keys', 800],
  ['Husky', 'husky', 800],
  ['Flex', 'flex', 900],
  ['Ramen bowl', 'ramen_bowl', 900],
  ['Corgi', 'corgi', 1000],
  ['Gamer ghost', 'gamer_ghost', 1000],
  ['Best Boos', 'best_boos', 1000],
  ['W pinata', 'w_pinata', 1000],
  ['Goat trophy', 'goat_trophy', 1000],
  ['Trophy cake', 'its_cake', 1000],
  ['Air travel', 'air_travel', 1000],
  ['Witch cat', 'witch_cat', 1000],
  ['Guitar', 'get_loud', 1000],
  ['Loot box', 'loot_box', 1000],
  ['Bubble heart', 'heart_you', 1500],
  ['Tube dancer', 'tube_dancer', 1500],
  ['Spill the tea', 'spill_the_tea', 1600],
  ['Skull dance', 'skull_dance', 2500],
  ['Headphones', 'headphones', 3600],
  ['Hound', 'hound', 3800],
  ['Mage', 'mage', 4200],
  ['Falling leaves', 'falling_leaves', 5000],
  ['Biscuit tin', 'biscuit_tin', 5000],
  ['Sushi', 'sushi', 5500],
  ['Hot pot', 'hotpot', 6800],
  ['Hooray', 'big_high_five', 7000],
  ['Rock star', 'guitar', 7800],
  ['Sports car', 'sports_car', 9500],
  ['Super GG', 'super_gg', 10000],
  ['Trifle smash', 'trifle_smash', 10000],
  ['Limo', 'limo', 10000],
  ['Matsuri', 'matsuri', 12000],
  ['Ball party', 'ball_party', 12000],
  ['Seal splash', 'clapping_seal', 12000],
  ['Gamer corgi', 'gamer_corgi', 15000],
  ['Tokyo Night', 'tokyo_night', 15000],
  ['Night market', 'night_market', 15500],
  ['Idol Life', 'idol_life', 17000],
  ['Victory spin', 'trophy_cake', 17000],
  ['Castle', 'castle', 18000],
  ['Happy Birthday', 'happy_birthday_jp', 20000],
  ['Racing game', 'racing_game', 20000],
  ['Seaside', 'seaside', 22500],
  ['Disco party', 'disco_ball', 39500],
];

// Other regions' Gifts, by name. ("Microphone" is two different Gifts there,
// 6 and 100 Jewels, so it's left out; their 200-Jewel "Sushi" loses to the
// picker's.)
const OTHER_REGIONS: ReadonlyArray<readonly [string, number]> = [
  ['888', 888],
  ['Sorena', 2],
  ['Yay', 2],
  ['Bow', 3],
  [':D', 5],
  ['GG', 5],
  ['X_X', 5],
  ['Shocked', 6],
  ['Thankful', 7],
  ['Heart', 10],
  ['Orange', 10],
  ['Donut', 30],
  ['GG hamster', 77],
  ['Tea money', 90],
  ['Matsuri Fan', 100],
  ['Ramen', 100],
  ['GG flame', 120],
  ['Numaru', 120],
  ['There there', 120],
  ['Waiting', 120],
  ['Kami', 150],
  ['Groundbreaking', 200],
  ['Cream soda', 250],
  ['Fired up', 250],
  ['Shaved ice', 250],
  ['Hand heart', 300],
  ['Tanghulu', 300],
  ['Cheers', 320],
  ['Konkon', 320],
  ['Precious', 320],
  ['This is the best!', 320],
  ['wwwww', 320],
  ['Bear ears', 380],
  ['Bunny ears', 380],
  ['GG Planet', 380],
  ['NF!', 380],
  ['Onigiri', 380],
  ['Takoyaki', 380],
  ['Good work', 400],
  ['Nice', 400],
  ['Bear bread', 500],
  ['Congratulations', 500],
  ['Have some takoyaki', 500],
  ['Kawaii crepe', 500],
  ['Pudding cat', 500],
  ['Wotagei (Blue)', 500],
  ['Wotagei (Cyan)', 500],
  ['Wotagei (Green)', 500],
  ['Wotagei (Light Green)', 500],
  ['Wotagei (Light Pink)', 500],
  ['Wotagei (Orange)', 500],
  ['Wotagei (Pink)', 500],
  ['Wotagei (Purple)', 500],
  ['Wotagei (Red)', 500],
  ['Wotagei (White)', 500],
  ['Wotagei (Yellow)', 500],
  ['Cheek heart', 550],
  ['Crying hamster', 600],
  ['Cat ears', 800],
  ['Fireworks', 1000],
  ['No way!', 1000],
  ['Party pigeon', 1000],
  ['Good job', 1200],
  ['Game trophy', 1500],
  ['Shimaenaga', 1500],
  ['Finger Heart Please', 2000],
  ['Maneki neko', 2000],
  ['Flower crown', 3000],
  ['Celebrate', 3990],
  ['Royal crown', 3990],
];

const BY_ARTWORK = new Map(PICKER.map(([, artwork, jewels]) => [artwork, jewels]));

/** A Gift's name as it's looked up: lowercase, one space between words. */
export const normalizeGiftName = (name: unknown): string => {
  return typeof name === 'string' ? name.normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase() : '';
};

/**
 * A Gift's artwork file, as it's looked up: the last part of its address,
 * without YouTube's size options or its extension
 * (`…/pdg/gift/assets/party_hat_320x320.png=w640-h640` → `party_hat_320x320`).
 */
export const giftArtworkName = (url: unknown): string => {
  if (typeof url !== 'string' || !url.includes('/pdg/gift/')) {
    return '';
  }

  const file = url.split('/').pop() ?? '';
  return (file.split('=')[0] ?? '').replace(/\.[a-z0-9]+$/i, '').toLowerCase();
};

const BY_NAME = new Map([
  ...OTHER_REGIONS.map(([name, jewels]) => [normalizeGiftName(name), jewels] as const),

  // The picker wins over another region's Gift of the same name.
  ...PICKER.map(([name, , jewels]) => [normalizeGiftName(name), jewels] as const),
]);

/**
 * What a Gift costs in Jewels, by its artwork's address or else its name;
 * null for one that isn't known.
 */
export const giftJewels = (name: string | null | undefined, artworkUrl?: string | null): number | null => {
  const artwork = giftArtworkName(artworkUrl);

  if (artwork && BY_ARTWORK.has(artwork)) {
    return BY_ARTWORK.get(artwork) ?? null;
  }

  return BY_NAME.get(normalizeGiftName(name)) ?? null;
};
