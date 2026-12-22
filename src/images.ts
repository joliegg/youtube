/**
 * YouTube's images at the size they're shown. Its image servers
 * (yt3/yt4.ggpht.com, lh3.googleusercontent.com) make each image at the size
 * its address asks for, in the options after the last `=`
 * (`=s64-c-k-c0x00ffffff-no-rj`, `=w24-h24-c-k-nd`). Live chat asks for
 * small ones (32 or 64 pixels), which are blurry on a stream.
 *
 * @module
 */

/**
 * What each kind of chat image is asked for at, in pixels: about three times
 * what a stream overlay shows, so they stay sharp at 1440p or 4K.
 */
export const IMAGE_SIZES = Object.freeze({
  avatar: 176,
  badge: 64,
  emoji: 96,
  sticker: 256,
});

// The servers that size images by their address.
const SIZED_HOSTS = /(^|\.)(ggpht\.com|googleusercontent\.com)$/;

// A size option: s64, w24, h24.
const SIZE_OPTION = /^[swh]\d+$/;

/** An address with a scheme: YouTube gives some as protocol-relative (`//lh3…`). */
export const withScheme = (url: string): string => {
  return url.startsWith('//') ? `https:${url}` : url;
};

/**
 * The same YouTube image at `size` pixels (its longest side), keeping its
 * other options (cropping, background). Any other image comes back as it was.
 */
export const imageAt = (url: string | null | undefined, size: number): string | null => {
  if (typeof url !== 'string' || !url) {
    return null;
  }

  let parsed: URL;

  try {
    parsed = new URL(withScheme(url));
  } catch {
    return url;
  }

  if (!SIZED_HOSTS.test(parsed.hostname)) {
    return url;
  }

  const path = parsed.pathname;
  const equals = path.lastIndexOf('=');

  if (equals === -1) {
    parsed.pathname = `${path}=s${size}`;
    return parsed.toString();
  }

  const options = path.slice(equals + 1).split('-').filter((option) => option && !SIZE_OPTION.test(option));
  parsed.pathname = `${path.slice(0, equals)}=${[`s${size}`, ...options].join('-')}`;
  return parsed.toString();
};

/** The largest of some thumbnails (`{ url, width }`), at `size` when given. */
export const largestImage = (thumbnails: unknown, size?: number): string | null => {
  const images = Array.isArray(thumbnails) ? thumbnails.filter((image) => typeof image?.url === 'string' && image.url) : [];

  if (images.length === 0) {
    return null;
  }

  // YouTube lists them smallest first, without always saying how wide.
  const largest = images.reduce((best, image) => ((image.width ?? 0) >= (best.width ?? 0) ? image : best));
  const url = withScheme(largest.url as string);
  return size ? imageAt(url, size) : url;
};
