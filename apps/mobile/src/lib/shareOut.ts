/** Sharing outside Inko from the installed app: the phone's own share sheet. The website has shareOut.web.ts. */
import { Platform, Share } from "react-native";
import type { ShareFacts } from "./shareWorkout";

export interface SharePicture {
  uri: string;
  file: Blob;
}

/** The picture is only drawn on the website for now. */
export const makePicture = async (_facts: ShareFacts, _photo: string | null): Promise<SharePicture | null> => null;

/**
 * Opens the share sheet.
 *
 * @returns false if this device has none, so the page shows its own choices
 */
export async function openShareSheet(text: string, _picture: SharePicture | null, photo: string | null): Promise<boolean> {
  // Android's sheet takes only words this way.
  await Share.share(Platform.OS === "ios" && photo ? { message: text, url: photo } : { message: text });
  return true;
}

export const savePicture = (_picture: SharePicture): void => {};
export const copyWords = async (_text: string): Promise<void> => {};
