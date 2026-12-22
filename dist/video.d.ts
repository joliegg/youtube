/**
 * What a video says it is (live, waiting, members-only, its category) and
 * what a finished stream's video has: its length, when it began, and its
 * storyboard (the preview frames the player shows along the bar).
 *
 * @module
 */
import type { Storyboard, Video } from './types.js';
/**
 * A video from youtubei.js's VideoInfo. Tolerates partial info (a test's, or
 * an error's): what isn't there reads as unknown, and never as live.
 */
export declare const readVideo: (info: any, videoId?: string) => Video;
/**
 * When each storyboard frame was taken, in seconds into the video: YouTube
 * spreads them evenly over the whole video.
 */
export declare const frameTimes: (storyboard: Storyboard, durationSeconds: number) => number[];
/**
 * Which frames to show, at most `maximum`: every one when they fit, an even
 * sample of them when the video is too long.
 */
export declare const chooseFrames: (storyboard: Storyboard, durationSeconds: number, maximum: number) => Array<{
    index: number;
    seconds: number;
}>;
/** Where frame `index` is: which of the storyboard's sheets, and where in it. */
export declare const frameSource: (storyboard: Storyboard, index: number) => {
    sheet: number;
    left: number;
    top: number;
};
/** The address of one of the storyboard's sheets (an image of many frames). */
export declare const sheetUrl: (storyboard: Storyboard, sheet: number) => string;
//# sourceMappingURL=video.d.ts.map