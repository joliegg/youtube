/**
 * Finding what a channel is broadcasting right now.
 *
 * @module
 */
import type { Session } from './session.js';
/**
 * The first video in a channel tab's raw data whose thumbnail has the live
 * badge (items come newest first); null when none has.
 */
export declare const findLiveLockup: (node: unknown) => string | null;
/**
 * The video a channel (a channel id or a handle) is broadcasting, or its
 * waiting room; null when it has neither.
 *
 * The Live tab is asked first: a channel's /live address names one video
 * only, and not always the one broadcasting (with a public stream scheduled
 * for later, it names that waiting room while a members-only stream is
 * live). /live still finds a waiting room, and only names a video while the
 * channel has one: an offline channel's leads to its page instead.
 */
export declare const findLiveVideo: (session: Session, channel: string) => Promise<string | null>;
//# sourceMappingURL=channel.d.ts.map