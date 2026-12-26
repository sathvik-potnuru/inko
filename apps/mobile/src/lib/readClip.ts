import { File } from "expo-file-system";

/**
 * Opens a finished recording so it can be uploaded. On a phone the recording is
 * a file. Expo's fetch can't upload a plain path, but its File works like a Blob.
 */
export async function readClip(uri: string): Promise<Blob> {
  return new File(uri);
}
