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
export declare const IMAGE_SIZES: Readonly<{
    avatar: 176;
    badge: 64;
    emoji: 96;
    sticker: 256;
}>;
/** An address with a scheme: YouTube gives some as protocol-relative (`//lh3…`). */
export declare const withScheme: (url: string) => string;
/**
 * The same YouTube image at `size` pixels (its longest side), keeping its
 * other options (cropping, background). Any other image comes back as it was.
 */
export declare const imageAt: (url: string | null | undefined, size: number) => string | null;
/** The largest of some thumbnails (`{ url, width }`), at `size` when given. */
export declare const largestImage: (thumbnails: unknown, size?: number) => string | null;
//# sourceMappingURL=images.d.ts.map