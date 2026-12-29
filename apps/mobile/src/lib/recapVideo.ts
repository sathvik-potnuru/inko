/** Saving the story as a video. Only a browser can record it for now; the website has recapVideo.web.ts. */
import type { SharePicture } from "./shareOut";

/** What stands around the drawing at this moment. */
export interface Frame {
  when: string;
  title: string;
  value: string;
  label: string;
  why: string;
}

export const canRecord = false;
/** @param now the words on screen, or null when the story is over */
export const recordStory = async (_drawing: unknown, _now: () => Frame | null): Promise<File> => {
  throw new Error("Not on this device");
};
/** @returns false if it was saved to the device instead of shared */
export const shareVideo = async (_video: File, _text: string): Promise<boolean> => false;
/** A picture as the feed keeps it, as a temporary address. */
export const forFeed = async (picture: SharePicture): Promise<string> => picture.uri;
