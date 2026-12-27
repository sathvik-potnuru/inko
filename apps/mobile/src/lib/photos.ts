/**
 * Where the photos of a post are kept. On a phone each is a file in the app's
 * own folder, and the post holds its name. In a browser see photos.web.ts.
 */
import { Directory, File, Paths } from "expo-file-system";
import { newId } from "./id";

const folder = () => new Directory(Paths.document, "posts");

/** Copies a photo out of the temporary folder, which the phone empties by itself. Returns what to save in the post. */
export async function keepPhoto(uri: string): Promise<string> {
  const dir = folder();
  if (!dir.exists) dir.create({ intermediates: true });
  const name = `${newId()}.jpg`;
  await new File(uri).copy(new File(dir, name));
  return name;
}

export const photoUri = (saved: string) => new File(folder(), saved).uri;

/** Deletes every photo that no post uses any more. */
export function sweepPhotos(used: readonly string[]): void {
  const dir = folder();
  if (!dir.exists) return;
  for (const item of dir.list()) if (item instanceof File && !used.includes(item.name)) item.delete();
}
